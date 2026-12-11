'use client';

import { useTranslations } from 'next-intl';
import { Headphones, VolumeX } from 'lucide-react';
import { Surface } from '@hermes/ui';
import type { UseRadioAudioResult } from '@/hooks/useRadioAudio';

interface AudioControlsProps {
  /** The `useRadioAudio` result owned by the page. */
  audio: UseRadioAudioResult;
}

/**
 * AudioControls — the receive-audio control on the operating page.
 *
 * Only the operational "Listen"/"Stop" lives here: it is the gesture that
 * unlocks playback and starts RX. Transmit and the output device are
 * configuration, handled on the `/connect` setup screen.
 */
export default function AudioControls({ audio }: AudioControlsProps) {
  const t = useTranslations('radio');
  const listening = audio.rxState === 'listening';

  return (
    <Surface className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <Headphones className="h-4 w-4" aria-hidden="true" />
          {t('audio')}
        </h2>
        {listening && (
          <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
            {t('audioLive')}
          </span>
        )}
      </div>

      {!audio.supported ? (
        <p className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
          {t('audioNotSupported')}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {listening ? (
            <button
              type="button"
              onClick={audio.stopRx}
              className="inline-flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground"
              style={{ minHeight: '44px' }}
            >
              <VolumeX className="h-4 w-4" aria-hidden="true" />
              {t('stopAudio')}
            </button>
          ) : (
            <button
              type="button"
              disabled={audio.rxState === 'starting'}
              onClick={() => void audio.startRx()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:bg-elevated disabled:text-disabled"
              style={{ minHeight: '44px' }}
            >
              <Headphones className="h-4 w-4" aria-hidden="true" />
              {audio.rxState === 'starting' ? t('startingAudio') : t('listen')}
            </button>
          )}
        </div>
      )}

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
        <p role="alert" className="rounded-lg border border-error/40 bg-error-soft px-3 py-2 text-sm text-error">
          {audio.error === 'not_supported' ? t('audioNotSupported') : audio.error}
        </p>
      )}
    </Surface>
  );
}
