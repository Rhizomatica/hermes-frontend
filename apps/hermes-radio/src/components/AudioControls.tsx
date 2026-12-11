'use client';

import { useTranslations } from 'next-intl';
import { Headphones, Mic, SlidersHorizontal, VolumeX } from 'lucide-react';
import { Surface } from '@hermes/ui';
import type { UseRadioAudioResult } from '@/hooks/useRadioAudio';

interface AudioControlsProps {
  /** The `useRadioAudio` result owned by the page. */
  audio: UseRadioAudioResult;
  /** Open the audio setup screen (`/connect`). */
  onOpenSetup: () => void;
}

const TOGGLE =
  'inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors';
const TOGGLE_ON = 'bg-primary text-primary-foreground hover:bg-primary-hover';
const TOGGLE_OFF = 'border border-border text-foreground hover:bg-elevated';

/**
 * AudioControls — receive/microphone card on the operating page.
 *
 * "Listen" starts RX (and unlocks playback); "Microphone" arms the mic for
 * PTT. Both are toggles. Device selection lives on the setup screen, reached
 * via the sliders button in the header.
 */
export default function AudioControls({ audio, onOpenSetup }: AudioControlsProps) {
  const t = useTranslations('radio');
  const listening = audio.rxState === 'listening';
  const micArmed = audio.txState === 'ready';

  if (!audio.supported) {
    return (
      <Surface>
        <p className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
          {t('audioNotSupported')}
        </p>
      </Surface>
    );
  }

  return (
    <Surface className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <Headphones className="h-4 w-4" aria-hidden="true" />
          {t('audio')}
        </h2>
        <div className="flex items-center gap-2">
          {listening && (
            <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
              {t('audioLive')}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenSetup}
            aria-label={t('audioChange')}
            title={t('audioChange')}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => (listening ? audio.stopRx() : void audio.startRx())}
          disabled={audio.rxState === 'starting'}
          aria-pressed={listening}
          className={`${TOGGLE} ${listening ? TOGGLE_ON : TOGGLE_OFF} disabled:opacity-50`}
          style={{ minHeight: '44px' }}
        >
          {listening ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Headphones className="h-4 w-4" aria-hidden="true" />
          )}
          {listening ? t('stopAudio') : t('listen')}
        </button>

        <button
          type="button"
          onClick={() => (micArmed ? audio.disableTx() : void audio.enableTx())}
          disabled={audio.txState === 'requesting'}
          aria-pressed={micArmed}
          className={`${TOGGLE} ${micArmed ? TOGGLE_ON : TOGGLE_OFF} disabled:opacity-50`}
          style={{ minHeight: '44px' }}
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          {audio.txState === 'requesting' ? t('micRequesting') : t('microphone')}
        </button>
      </div>

      {audio.unlockFailed && (
        <button
          type="button"
          onClick={() => void audio.retryUnlock()}
          className="w-full rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm font-semibold text-warning"
          style={{ minHeight: '44px' }}
        >
          {t('audioUnlock')}
        </button>
      )}

      {audio.error && (
        <p role="alert" className="text-xs text-error">
          {audio.error === 'not_supported' ? t('audioNotSupported') : audio.error}
        </p>
      )}
    </Surface>
  );
}
