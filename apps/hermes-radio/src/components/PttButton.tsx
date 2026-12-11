'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Mic, Pin } from 'lucide-react';
import type { PttError, UsePttResult } from '@/hooks/usePtt';

type Mode = 'hold' | 'latch';

interface PttButtonProps {
  /** The lifted `usePtt` state, owned by the page so audio can follow PTT. */
  ptt: UsePttResult;
  mode: Mode;
  onToggleMode: () => void;
}

/**
 * PttButton — hold-to-talk by default, with an optional latch mode.
 *
 * Every release path lives in `usePtt`; this component wires the pointer
 * events (down/up/cancel/leave/lost capture) and the Escape key.
 */
export default function PttButton({ ptt, mode, onToggleMode }: PttButtonProps) {
  const t = useTranslations('radio');
  const { keyed, release } = ptt;

  useEffect(() => {
    if (!keyed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        release();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyed, release]);

  function message(error: PttError): string {
    switch (error.code) {
      case 'no_ptt':
      case 'busy':
        return t('pttBusy');
      case 'rate_limited':
        return t('pttRateLimited', { seconds: ptt.cooldown });
      case 'tx_not_confirmed':
        return t('pttNotKeyed');
      case 'not_connected':
        return t('notConnected');
      default:
        return error.message;
    }
  }

  return (
    <section aria-label={t('ptt')} className="space-y-2">
      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={ptt.keyed}
          disabled={!ptt.canTransmit && !ptt.keyed}
          onPointerDown={(event) => {
            if (mode !== 'hold') return;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            void ptt.press('hold');
          }}
          onPointerUp={() => {
            if (mode === 'hold') ptt.release();
          }}
          onPointerCancel={() => {
            if (mode === 'hold') ptt.release();
          }}
          onPointerLeave={() => {
            if (mode === 'hold') ptt.release();
          }}
          onLostPointerCapture={() => {
            if (mode === 'hold') ptt.release();
          }}
          onClick={() => {
            if (mode === 'latch') ptt.toggleLatch();
          }}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-5 text-lg font-black uppercase tracking-wide text-primary-foreground shadow-sm transition-colors ${
            ptt.keyed
              ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
              : 'bg-primary hover:bg-primary-hover disabled:bg-elevated disabled:text-disabled'
          }`}
          style={{ minHeight: '88px' }}
        >
          <Mic className="h-6 w-6" aria-hidden="true" />
          {ptt.keyed ? t('stop') : mode === 'latch' ? t('pttLatch') : t('pttHold')}
        </button>

        <button
          type="button"
          onClick={() => {
            if (ptt.keyed) ptt.release();
            onToggleMode();
          }}
          aria-pressed={mode === 'latch'}
          className={`flex w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold ${
            mode === 'latch'
              ? 'border-primary bg-brand-soft text-primary'
              : 'border-border text-muted-foreground'
          }`}
          style={{ minHeight: '88px' }}
        >
          <Pin className="h-4 w-4" aria-hidden="true" />
          {t('latch')}
        </button>
      </div>

      {ptt.cooldown > 0 && (
        <p className="text-sm text-warning" role="status">
          {t('pttRateLimited', { seconds: ptt.cooldown })}
        </p>
      )}

      {ptt.error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-error/40 bg-error-soft px-3 py-2 text-sm text-error"
        >
          <span>{message(ptt.error)}</span>
          <button
            type="button"
            onClick={ptt.clearError}
            className="shrink-0 text-xs font-semibold underline"
          >
            {t('dismiss')}
          </button>
        </div>
      )}
    </section>
  );
}
