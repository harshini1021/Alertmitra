import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';
import { transcribeAudioApi } from '../services/api';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const SEGMENT_SECONDS = 24; // Safely under Sarvam REST 30s limit — fewer mid-sentence splits!

/**
 * Reliable continuous voice input button:
 * - When Sarvam AI Saaras is configured, uses SEAMLESS multi-chunk recording:
 *   automatically rotates into a fresh 24s audio segment while you keep speaking,
 *   transcribes every segment in order, and APPENDS all text (never cuts off at 25s
 *   and never drops earlier sentences!).
 * - Falls back cleanly to browser SpeechRecognition if Sarvam isn't configured.
 */
export default function MiniVoiceInput({
  language = 'te',
  currentValue = '',
  onTranscript,
  disabled = false,
}) {
  const { backendInfo } = useAlertMitra();
  const { stop: stopSpeaking, setAgentStatus } = useVoice();
  const useSarvam = Boolean(backendInfo?.sarvam_configured);

  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const mediaRecorderRef = useRef(null);
  const segmentTimerRef = useRef(null);
  const clockTimerRef = useRef(null);
  const streamRef = useRef(null);
  const userStoppedRef = useRef(false);
  const pendingUploadsRef = useRef(0);
  const uploadChainRef = useRef(Promise.resolve());
  const accumulatedRef = useRef('');
  const recognitionRef = useRef(null);
  const committedRef = useRef('');
  const sessionRef = useRef('');
  const valueRef = useRef(currentValue);
  const onTranscriptRef = useRef(onTranscript);
  const languageRef = useRef(language);
  const isMountedRef = useRef(true);

  useEffect(() => {
    valueRef.current = currentValue;
  }, [currentValue]);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const stopTimers = () => {
    if (segmentTimerRef.current) {
      clearTimeout(segmentTimerRef.current);
      segmentTimerRef.current = null;
    }
    if (clockTimerRef.current) {
      clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      userStoppedRef.current = true;
      stopTimers();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const joinParts = (a, b) => [a.trim(), b.trim()].filter(Boolean).join(' ');

  const enqueueSegmentTranscription = (blob) => {
    if (!blob || blob.size < 400 || !isMountedRef.current) return;

    pendingUploadsRef.current += 1;
    setTranscribing(true);

    // Chain uploads sequentially so segment 1 ALWAYS appears before segment 2!
    uploadChainRef.current = uploadChainRef.current
      .then(async () => {
        if (!isMountedRef.current) return;
        const activeLang = languageRef.current;
        try {
          let result;
          try {
            result = await transcribeAudioApi({ audioBlob: blob, language: activeLang });
          } catch {
            // One automatic retry on transient network/API hiccup
            result = await transcribeAudioApi({ audioBlob: blob, language: activeLang });
          }
          if (!isMountedRef.current) return;
          if (result.configured && result.transcript) {
            // Respect any manual edits the user typed while this chunk was uploading
            const latestBase = (valueRef.current || accumulatedRef.current || '').trim();
            accumulatedRef.current = joinParts(latestBase, result.transcript);
            onTranscriptRef.current(accumulatedRef.current);
          }
        } catch {
          if (!isMountedRef.current) return;
          setErrorMsg(
            activeLang === 'te'
              ? 'ఒక ఆడియో భాగం మారలేదు. దయచేసి స్పష్టంగా మళ్ళీ ప్రయత్నించండి.'
              : 'One audio segment failed to transcribe. Earlier text was kept safely.'
          );
        } finally {
          pendingUploadsRef.current = Math.max(0, pendingUploadsRef.current - 1);
          if (isMountedRef.current && pendingUploadsRef.current === 0) {
            setTranscribing(false);
          }
        }
      })
      .catch(() => {
        pendingUploadsRef.current = Math.max(0, pendingUploadsRef.current - 1);
        if (isMountedRef.current && pendingUploadsRef.current === 0) {
          setTranscribing(false);
        }
      });
  };

  const startSingleSegment = (stream) => {
    if (!stream || userStoppedRef.current) return;

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : '';

    const recorderOptions = mimeType
      ? { mimeType, audioBitsPerSecond: 128000 }
      : { audioBitsPerSecond: 128000 };
    const recorder = new MediaRecorder(stream, recorderOptions);

    const chunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onstop = () => {
      // Strip ";codecs=opus" so Sarvam AI always receives a clean base MIME type (e.g. "audio/webm")
      const baseType = (recorder.mimeType || 'audio/webm').split(';', 1)[0].trim() || 'audio/webm';
      const blob = new Blob(chunks, { type: baseType });
      enqueueSegmentTranscription(blob);

      // If user has NOT pressed Stop, immediately start the next segment on the SAME stream!
      if (!userStoppedRef.current && streamRef.current) {
        startSingleSegment(streamRef.current);
      } else if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };

    mediaRecorderRef.current = recorder;
    // Flush audio chunks every 250ms so opening/closing syllables are never dropped
    recorder.start(250);

    // Seamlessly rotate every 24s so user can talk for minutes without any cutoff or error!
    if (segmentTimerRef.current) clearTimeout(segmentTimerRef.current);
    segmentTimerRef.current = setTimeout(() => {
      if (!userStoppedRef.current && recorder.state !== 'inactive') {
        recorder.stop();
      }
    }, SEGMENT_SECONDS * 1000);
  };

  // Path 1: Seamless multi-chunk Sarvam AI Saaras STT
  const startSarvamRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(
        language === 'te'
          ? 'మైక్రోఫోన్ అందుబాటులో లేదు.'
          : 'Microphone not available.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;
      userStoppedRef.current = false;
      accumulatedRef.current = (valueRef.current || '').trim();
      uploadChainRef.current = Promise.resolve();
      pendingUploadsRef.current = 0;

      setListening(true);
      setAgentStatus('listening');
      setElapsedSec(0);
      setInfoMsg(
        language === 'te'
          ? 'ఆగకుండా ఎంత సేపైనా మాట్లాడవచ్చు — పూర్తయ్యాక ఆపండి నొక్కండి.'
          : 'Speak as long as you need — tap Stop when finished.'
      );

      clockTimerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);

      startSingleSegment(stream);
    } catch {
      setErrorMsg(
        language === 'te'
          ? 'మైక్ అనుమతి ఇవ్వండి లేదా టైప్ చేయండి.'
          : 'Allow mic access or type instead.'
      );
    }
  };

  // Path 2: Browser SpeechRecognition fallback
  const launchBrowserSTT = () => {
    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setErrorMsg(
        language === 'te'
          ? 'ఈ బ్రౌజర్‌లో వాయిస్ అందుబాటులో లేదు (Chrome/Edge వాడండి).'
          : 'Voice input requires Chrome or Edge.'
      );
      return false;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = language === 'te' ? 'te-IN' : 'en-IN';
      rec.continuous = true;
      rec.interimResults = true;
      sessionRef.current = '';

      rec.onresult = (event) => {
        let finalPart = '';
        let interimPart = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalPart += `${piece} `;
          } else {
            interimPart += `${piece} `;
          }
        }
        const spoken = joinParts(finalPart, interimPart);
        if (spoken) {
          sessionRef.current = spoken;
          onTranscript(joinParts(committedRef.current, spoken));
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'aborted') return;
        userStoppedRef.current = true;
        stopTimers();
        setListening(false);
        setErrorMsg(
          language === 'te'
            ? `మైక్ సమస్య (${event.error}). దయచేసి టైప్ చేయండి.`
            : `Mic issue (${event.error}). Please type instead.`
        );
      };

      rec.onend = () => {
        if (sessionRef.current) {
          committedRef.current = joinParts(committedRef.current, sessionRef.current);
          sessionRef.current = '';
          onTranscript(committedRef.current);
        }
        recognitionRef.current = null;
        if (!userStoppedRef.current) {
          setTimeout(() => {
            if (!userStoppedRef.current) launchBrowserSTT();
          }, 150);
          return;
        }
        stopTimers();
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      return true;
    } catch {
      return false;
    }
  };

  const handleToggle = () => {
    setErrorMsg('');

    if (listening) {
      userStoppedRef.current = true;
      stopTimers();
      setInfoMsg('');
      if (useSarvam && mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        setListening(false);
        setAgentStatus('idle');
        return;
      }
      if (sessionRef.current) {
        committedRef.current = joinParts(committedRef.current, sessionRef.current);
        sessionRef.current = '';
        onTranscript(committedRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setListening(false);
      setAgentStatus('idle');
      return;
    }

    // Always mute AI voice playback BEFORE opening the microphone (prevents echo!)
    stopSpeaking();

    if (useSarvam) {
      startSarvamRecording();
      return;
    }

    userStoppedRef.current = false;
    committedRef.current = (valueRef.current || '').trim();
    sessionRef.current = '';
    setElapsedSec(0);
    clockTimerRef.current = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    if (launchBrowserSTT()) {
      setListening(true);
      setAgentStatus('listening');
    } else {
      stopTimers();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.2rem' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`btn ${listening ? 'btn-danger' : 'btn-teal'}`}
        style={{ padding: '0.52rem 0.85rem', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
        aria-label={
          listening
            ? language === 'te'
              ? 'రికార్డింగ్ ఆపండి'
              : 'Stop speaking'
            : language === 'te'
            ? 'మాట్లాడి జవాబు చెప్పండి'
            : 'Speak your answer'
        }
      >
        {transcribing && !listening ? (
          <Loader2 size={15} />
        ) : listening ? (
          <Square size={15} />
        ) : (
          <Mic size={15} />
        )}
        <span>
          {listening
            ? language === 'te'
              ? `ఆపండి (${elapsedSec}s)`
              : `Stop (${elapsedSec}s)`
            : transcribing
            ? language === 'te'
              ? 'మారుస్తోంది...'
              : 'Converting...'
            : language === 'te'
            ? 'మాట్లాడండి'
            : 'Speak'}
        </span>
      </button>
      {infoMsg && !errorMsg && (
        <span className="text-xs" style={{ color: 'var(--color-teal-dark)', textAlign: 'right', maxWidth: '220px' }}>
          {infoMsg}
        </span>
      )}
      {errorMsg && (
        <span className="text-xs" style={{ color: 'var(--color-danger)', textAlign: 'right', maxWidth: '220px' }}>
          {errorMsg}
        </span>
      )}
    </div>
  );
}
