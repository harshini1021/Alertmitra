import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { speakTextApi } from '../services/api';
import { useAlertMitra } from './AlertMitraContext';

const VoiceContext = createContext(null);

/**
 * Single global Voice & Audio Controller for AlertMitra AI.
 *
 * Guarantees:
 * - Zero overlapping audio anywhere in the app (starting new speech always stops old speech)
 * - Sequential playback of Sarvam Bulbul audio_segments (no truncated responses)
 * - Reliable Pause / Resume / Stop / Replay controls for both Sarvam WAV and browser TTS
 * - Shared live state: 'idle' | 'listening' | 'thinking' | 'speaking'
 */
export function VoiceProvider({ children }) {
  const { language, selectedVoice, setSelectedVoice, voiceOptions, backendInfo } =
    useAlertMitra();

  const [agentStatus, setAgentStatus] = useState('idle'); // idle | listening | thinking | speaking
  const [isPaused, setIsPaused] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechPace, setSpeechPace] = useState(0.94); // 0.85 Slow | 0.94 Normal | 1.1 Fast
  const [activeEngineLabel, setActiveEngineLabel] = useState('');
  const [lastSpokenText, setLastSpokenText] = useState('');
  const [lastSpokenLang, setLastSpokenLang] = useState('te');
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  // Incrementing playback ID ensures stale async fetches/callbacks can never overlap
  const playbackIdRef = useRef(0);
  const audioRef = useRef(null);
  const segmentsRef = useRef([]);
  const segmentIdxRef = useRef(0);
  const usingBrowserTtsRef = useRef(false);
  const lastLangRef = useRef(language);

  useEffect(() => {
    lastLangRef.current = language;
  }, [language]);

  const cleanupPlayback = useCallback((resetStatus = true) => {
    playbackIdRef.current += 1;

    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      try {
        audioRef.current.pause();
        audioRef.current.src = '';
      } catch {
        // ignore
      }
      audioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    segmentsRef.current = [];
    segmentIdxRef.current = 0;
    usingBrowserTtsRef.current = false;
    setIsPaused(false);
    setAutoplayBlocked(false);
    if (resetStatus) {
      setAgentStatus((prev) => (prev === 'speaking' ? 'idle' : prev));
    }
  }, []);

  // Cleanup strictly on app unmount
  useEffect(() => {
    return () => {
      cleanupPlayback(true);
    };
  }, [cleanupPlayback]);

  const playBrowserFallback = useCallback(
    (text, lang, myId) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (playbackIdRef.current === myId) {
          setAgentStatus('idle');
          setVoiceError(
            lang === 'te'
              ? 'ఈ బ్రౌజర్‌లో వాయిస్ ప్లేబ్యాక్ అందుబాటులో లేదు.'
              : 'Audio playback is unavailable in this browser.'
          );
        }
        return;
      }

      usingBrowserTtsRef.current = true;
      setActiveEngineLabel(
        lang === 'te' ? 'తెలుగు బ్రౌజర్ వాయిస్ (Fallback)' : 'Browser Voice (Fallback)'
      );
      setAgentStatus('speaking');
      setIsPaused(false);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'te' ? 'te-IN' : 'en-IN';
      utterance.rate = 0.92;

      utterance.onend = () => {
        if (playbackIdRef.current === myId) {
          usingBrowserTtsRef.current = false;
          setIsPaused(false);
          setAgentStatus('idle');
        }
      };

      utterance.onerror = () => {
        if (playbackIdRef.current === myId) {
          usingBrowserTtsRef.current = false;
          setIsPaused(false);
          setAgentStatus('idle');
        }
      };

      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    },
    []
  );

  const playSegmentAt = useCallback(
    async (idx, myId, mimeType, fallbackText, lang) => {
      if (playbackIdRef.current !== myId) return;

      const list = segmentsRef.current;
      if (!list || idx >= list.length) {
        audioRef.current = null;
        setIsPaused(false);
        setAgentStatus('idle');
        return;
      }

      segmentIdxRef.current = idx;
      const audio = new Audio(`data:${mimeType};base64,${list[idx]}`);
      audioRef.current = audio;

      audio.onended = () => {
        if (playbackIdRef.current === myId) {
          playSegmentAt(idx + 1, myId, mimeType, fallbackText, lang);
        }
      };

      audio.onerror = () => {
        if (playbackIdRef.current === myId) {
          playBrowserFallback(fallbackText, lang, myId);
        }
      };

      try {
        setAgentStatus('speaking');
        setIsPaused(false);
        setAutoplayBlocked(false);
        await audio.play();
      } catch (err) {
        if (playbackIdRef.current !== myId) return;
        // Browsers may block autoplay before a user gesture — show Replay button instead of failing silently
        if (err?.name === 'NotAllowedError') {
          setAutoplayBlocked(true);
          setAgentStatus('idle');
        } else {
          playBrowserFallback(fallbackText, lang, myId);
        }
      }
    },
    [playBrowserFallback]
  );

  const speak = useCallback(
    async (rawText, opts = {}) => {
      const text = (rawText || '').trim();
      if (!text) return;

      const lang = opts.lang || lastLangRef.current || 'te';
      const speaker = opts.speaker || selectedVoice || 'kavitha';
      const pace = opts.pace ?? speechPace ?? 0.94;
      const force = Boolean(opts.force);

      if (!force && !autoSpeak) {
        setLastSpokenText(text);
        setLastSpokenLang(lang);
        return;
      }

      // Stop any running audio FIRST so speech never overlaps
      cleanupPlayback(false);
      const myId = playbackIdRef.current;

      setVoiceError('');
      setAutoplayBlocked(false);
      setLastSpokenText(text);
      setLastSpokenLang(lang);

      // Prefer Sarvam AI Bulbul TTS whenever configured on backend
      if (backendInfo?.sarvam_configured) {
        try {
          setAgentStatus('thinking');
          setActiveEngineLabel(`Sarvam Bulbul (${speaker})`);
          const data = await speakTextApi({
            text,
            language: lang,
            speaker,
            pace,
          });
          if (playbackIdRef.current !== myId) return;

          const segments =
            Array.isArray(data.audio_segments) && data.audio_segments.length > 0
              ? data.audio_segments
              : data.audio_base64
              ? [data.audio_base64]
              : [];

          if (data.configured && segments.length > 0) {
            segmentsRef.current = segments;
            setActiveEngineLabel(data.provider || `Sarvam Bulbul (${speaker})`);
            await playSegmentAt(0, myId, data.mime_type || 'audio/wav', text, lang);
            return;
          }
        } catch {
          if (playbackIdRef.current !== myId) return;
          // Fall back gracefully to browser speech synthesis
        }
      }

      if (playbackIdRef.current === myId) {
        playBrowserFallback(text, lang, myId);
      }
    },
    [
      autoSpeak,
      backendInfo?.sarvam_configured,
      cleanupPlayback,
      playBrowserFallback,
      playSegmentAt,
      selectedVoice,
      speechPace,
    ]
  );

  const pause = useCallback(() => {
    if (agentStatus !== 'speaking') return;
    if (usingBrowserTtsRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.pause();
        setIsPaused(true);
      } catch {
        // ignore
      }
      return;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        setIsPaused(true);
      } catch {
        // ignore
      }
    }
  }, [agentStatus]);

  const resume = useCallback(() => {
    if (!isPaused) return;
    if (usingBrowserTtsRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } catch {
        // ignore
      }
      return;
    }
    if (audioRef.current) {
      audioRef.current
        .play()
        .then(() => setIsPaused(false))
        .catch(() => {});
    }
  }, [isPaused]);

  const stop = useCallback(() => {
    cleanupPlayback(true);
    setAgentStatus('idle');
  }, [cleanupPlayback]);

  const replay = useCallback(() => {
    if (!lastSpokenText) return;
    speak(lastSpokenText, { lang: lastSpokenLang, force: true });
  }, [lastSpokenLang, lastSpokenText, speak]);

  const value = useMemo(
    () => ({
      agentStatus,
      setAgentStatus,
      isSpeaking: agentStatus === 'speaking',
      isPaused,
      autoSpeak,
      setAutoSpeak,
      speechPace,
      setSpeechPace,
      activeEngineLabel,
      lastSpokenText,
      autoplayBlocked,
      voiceError,
      selectedVoice,
      setSelectedVoice,
      voiceOptions,
      speak,
      pause,
      resume,
      stop,
      replay,
    }),
    [
      agentStatus,
      isPaused,
      autoSpeak,
      speechPace,
      activeEngineLabel,
      lastSpokenText,
      autoplayBlocked,
      voiceError,
      selectedVoice,
      setSelectedVoice,
      voiceOptions,
      speak,
      pause,
      resume,
      stop,
      replay,
    ]
  );

  return (
    <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>
  );
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) {
    throw new Error('useVoice must be used inside VoiceProvider');
  }
  return ctx;
}
