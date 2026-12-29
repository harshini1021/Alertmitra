import {
  Mic,
  Loader2,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Square,
  RotateCcw,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';

/**
 * Compact global voice controller shown across AlertMitra AI.
 * Displays live agent status (Listening / Thinking / Speaking / Ready)
 * and prevents overlapping speech with Replay, Pause/Resume, Stop & Auto-Speak controls.
 */
export default function VoiceStatusBar() {
  const { language, backendInfo } = useAlertMitra();
  const {
    agentStatus,
    isSpeaking,
    isPaused,
    autoSpeak,
    setAutoSpeak,
    speechPace,
    setSpeechPace,
    activeEngineLabel,
    lastSpokenText,
    autoplayBlocked,
    selectedVoice,
    setSelectedVoice,
    voiceOptions,
    pause,
    resume,
    stop,
    replay,
  } = useVoice();

  const isTe = language === 'te';

  const statusMeta = {
    listening: {
      label: isTe ? 'వినబడుతోంది... మాట్లాడండి' : 'Listening...',
      className: 'badge-danger',
      icon: Mic,
    },
    thinking: {
      label: isTe ? 'ఆలోచిస్తోంది...' : 'Thinking...',
      className: 'badge-warning',
      icon: Loader2,
    },
    speaking: {
      label: isPaused
        ? isTe
          ? 'ఆపబడింది (Paused)'
          : 'Paused'
        : isTe
        ? 'మాట్లాడుతోంది...'
        : 'Speaking...',
      className: 'badge-teal',
      icon: Volume2,
    },
    idle: {
      label: isTe ? 'వాయిస్ సిద్ధంగా ఉంది' : 'Voice Ready',
      className: 'badge-blue',
      icon: autoSpeak ? Volume2 : VolumeX,
    },
  };

  const current = statusMeta[agentStatus] || statusMeta.idle;
  const StatusIcon = current.icon;

  return (
    <div
      className="no-print"
      style={{
        background: '#ffffff',
        borderBottom: '1px solid var(--color-border)',
        padding: '0.45rem 1rem',
      }}
      role="region"
      aria-label={isTe ? 'వాయిస్ నియంత్రణలు' : 'Voice controls'}
    >
      <div
        style={{
          maxWidth: 'var(--max-width)',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
          flexWrap: 'wrap',
        }}
      >
        {/* Live Agent Status Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span className={`badge ${current.className}`}>
            <StatusIcon size={14} aria-hidden="true" />
            <span>{current.label}</span>
          </span>

          {activeEngineLabel && (
            <span className="text-xs text-muted">{activeEngineLabel}</span>
          )}

          {autoplayBlocked && lastSpokenText && (
            <button
              type="button"
              className="btn btn-teal"
              style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem' }}
              onClick={replay}
            >
              <Play size={13} />
              <span>{isTe ? 'వినడానికి నొక్కండి' : 'Tap to Play Audio'}</span>
            </button>
          )}
        </div>

        {/* Playback Controls + Voice Selector + Auto-Speak Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          {backendInfo?.sarvam_configured && (
            <select
              className="input"
              aria-label={isTe ? 'తెలుగు గొంతు ఎంచుకోండి' : 'Select Telugu voice'}
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              style={{
                padding: '0.25rem 0.5rem',
                fontSize: '0.78rem',
                width: 'auto',
                minWidth: '145px',
              }}
            >
              {voiceOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label[language] || v.label.en}
                </option>
              ))}
            </select>
          )}

          {backendInfo?.sarvam_configured && (
            <select
              className="input"
              aria-label={isTe ? 'మాట వేగం ఎంచుకోండి' : 'Select speech speed'}
              value={speechPace}
              onChange={(e) => setSpeechPace(Number(e.target.value))}
              style={{
                padding: '0.25rem 0.45rem',
                fontSize: '0.78rem',
                width: 'auto',
                minWidth: '92px',
              }}
            >
              <option value={0.85}>{isTe ? 'నెమ్మది (0.85x)' : 'Slow (0.85x)'}</option>
              <option value={0.94}>{isTe ? 'సాధారణం (0.94x)' : 'Normal (0.94x)'}</option>
              <option value={1.1}>{isTe ? 'వేగం (1.1x)' : 'Fast (1.1x)'}</option>
            </select>
          )}

          {isSpeaking && !isPaused && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.28rem 0.62rem', fontSize: '0.78rem' }}
              onClick={pause}
            >
              <Pause size={13} />
              <span>{isTe ? 'పాజ్' : 'Pause'}</span>
            </button>
          )}

          {isSpeaking && isPaused && (
            <button
              type="button"
              className="btn btn-teal"
              style={{ padding: '0.28rem 0.62rem', fontSize: '0.78rem' }}
              onClick={resume}
            >
              <Play size={13} />
              <span>{isTe ? 'కొనసాగించు' : 'Resume'}</span>
            </button>
          )}

          {isSpeaking && (
            <button
              type="button"
              className="btn btn-danger"
              style={{ padding: '0.28rem 0.62rem', fontSize: '0.78rem' }}
              onClick={stop}
            >
              <Square size={12} />
              <span>{isTe ? 'ఆపు' : 'Stop'}</span>
            </button>
          )}

          {lastSpokenText && !isSpeaking && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.28rem 0.62rem', fontSize: '0.78rem' }}
              onClick={replay}
            >
              <RotateCcw size={13} />
              <span>{isTe ? 'మళ్ళీ వినండి' : 'Replay'}</span>
            </button>
          )}

          <button
            type="button"
            className={`btn ${autoSpeak ? 'btn-teal' : 'btn-outline'}`}
            style={{ padding: '0.28rem 0.68rem', fontSize: '0.78rem' }}
            onClick={() => {
              if (autoSpeak && isSpeaking) stop();
              setAutoSpeak((prev) => !prev);
            }}
            aria-pressed={autoSpeak}
          >
            {autoSpeak ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span>
              {isTe
                ? `ఆటో వాయిస్: ${autoSpeak ? 'ON' : 'OFF'}`
                : `Auto-Speak: ${autoSpeak ? 'ON' : 'OFF'}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
