'use client';

import { useTranslations } from 'next-intl';
import { Headphones, SlidersHorizontal, Unplug } from 'lucide-react';
import type { UseRadioAudioResult } from '@/hooks/useRadioAudio';

interface AudioControlsProps {
  /** The `useRadioAudio` result owned by the page. */
  audio: UseRadioAudioResult;
  /** Open the audio setup screen (`/connect`). */
  onOpenSetup: () => void;
}

/**
 * AudioControls — a compact receive control for the operating page's bottom
 * bar. Disconnect closes the peer and releases the microphone too.
 */
export default function AudioControls({ audio, onOpenSetup }: AudioControlsProps) {
  const t = useTranslations('radio');
  const listening = audio.rxState === 'listening';

  if (!audio.supported) {
    return (
      <p className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
        {t('audioNotSupported')}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => (listening ? audio.stopRx() : void audio.enableTx())}
          disabled={audio.rxState === 'starting'}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold transition-colors ${
            listening
              ? 'border border-border bg-elevated text-foreground hover:border-primary'
              : 'border border-border text-foreground hover:bg-elevated'
          } disabled:opacity-50`}
          style={{ minHeight: '44px' }}
        >
          {listening ? (
            <>
              <Unplug className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="leading-tight">
                {t('disconnectWebRTC')}
                <span className="block text-xs font-normal">
                  {audio.txState === 'ready' ? t('rxAndMic') : t('rxOnly')}
                </span>
              </span>
            </>
          ) : (
            <>
              <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('listen')}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSetup}
          className="flex w-20 shrink-0 items-center justify-center gap-1 rounded-lg border border-border text-xs font-semibold text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
          style={{ minHeight: '44px' }}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {t('audioChange')}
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
    </div>
  );
}
