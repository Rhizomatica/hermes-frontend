'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Surface } from '@hermes/ui';
import { useRadio } from '@/providers/RadioProvider';
import { useRadioAudio } from '@/hooks/useRadioAudio';
import AudioDevicePicker from '@/components/AudioDevicePicker';

interface AudioControlsProps {
  /** True while this client holds PTT — the mic unmutes only then. */
  keyed: boolean;
}

/**
 * AudioControls — receive/transmit audio over WebRTC.
 *
 * Renders the `<audio>` element the hook streams into, plus the gesture-driven
 * "Listen" and "Enable transmit" controls. `useRadioAudio` owns the peer
 * connection and signaling; this component only wires up the buttons.
 */
export default function AudioControls({ keyed }: AudioControlsProps) {
  const t = useTranslations('radio');
  const { send, connectionState, role } = useRadio();
  const audioRef = useRef<HTMLAudioElement>(null);
  const audio = useRadioAudio({ send, connectionState, keyed, audioRef });

  const operator = role !== 'readonly';
  const online = connectionState === 'connected';
  const listening = audio.rxState === 'listening';
  const transmitting = audio.txState === 'ready';

  return (
    <Surface className="space-y-3">
      <audio ref={audioRef} autoPlay playsInline className="hidden" />

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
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
              className="rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground"
              style={{ minHeight: '44px' }}
            >
              {t('stopAudio')}
            </button>
          ) : (
            <button
              type="button"
              disabled={!online || audio.rxState === 'starting'}
              onClick={() => void audio.startRx()}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:bg-elevated disabled:text-disabled"
              style={{ minHeight: '44px' }}
            >
              {audio.rxState === 'starting' ? t('startingAudio') : t('listen')}
            </button>
          )}

          {operator &&
            (transmitting ? (
              <button
                type="button"
                onClick={audio.disableTx}
                className="rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground"
                style={{ minHeight: '44px' }}
              >
                {t('disableTx')}
              </button>
            ) : (
              <button
                type="button"
                disabled={!online || audio.txState === 'requesting'}
                onClick={() => void audio.enableTx()}
                className="rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:border-border disabled:text-disabled"
                style={{ minHeight: '44px' }}
              >
                {audio.txState === 'requesting' ? t('micRequesting') : t('enableTx')}
              </button>
            ))}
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

      <AudioDevicePicker audioRef={audioRef} />
    </Surface>
  );
}
