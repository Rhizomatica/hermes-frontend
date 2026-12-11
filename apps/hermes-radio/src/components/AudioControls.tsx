'use client';

import { useTranslations } from 'next-intl';
import { Headphones, SlidersHorizontal, VolumeX } from 'lucide-react';
import { Surface } from '@hermes/ui';
import type { UseRadioAudioResult } from '@/hooks/useRadioAudio';

interface AudioControlsProps {
  /** The `useRadioAudio` result owned by the page. */
  audio: UseRadioAudioResult;
  /** Open the audio setup screen (`/connect`). */
  onOpenSetup: () => void;
}

/**
 * AudioControls — the receive control on the operating page.
 *
 * "Listen" starts/stops RX and is the gesture that unlocks playback. The
 * microphone and devices are hardware configuration, reached via the subtle
 * "Audio setup" link below.
 */
export default function AudioControls({ audio, onOpenSetup }: AudioControlsProps) {
  const t = useTranslations('radio');
  const listening = audio.rxState === 'listening';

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
    <Surface className="space-y-2">
      <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Headphones className="h-4 w-4" aria-hidden="true" />
        {t('listen')}
      </h2>

      <button
        type="button"
        onClick={() => (listening ? audio.stopRx() : void audio.startRx())}
        disabled={audio.rxState === 'starting'}
        aria-pressed={listening}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
          listening
            ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
            : 'border border-border text-foreground hover:bg-elevated'
        } disabled:opacity-50`}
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
        onClick={onOpenSetup}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
        style={{ minHeight: '32px' }}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        {t('audioChange')}
      </button>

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
