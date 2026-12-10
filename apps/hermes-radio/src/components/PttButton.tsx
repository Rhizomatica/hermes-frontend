'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { usePtt, type PttError } from '@/hooks/usePtt';
import { useRadio } from '@/providers/RadioProvider';

type Mode = 'hold' | 'latch';

/**
 * PttButton — hold-to-talk by default, with an optional latch mode.
 *
 * Every release path lives in `usePtt`; this component wires the pointer
 * events (down/up/cancel/leave/lost capture) and the Escape key.
 */
export default function PttButton() {
  const t = useTranslations('radio');
  const { state, send, connectionState, role } = useRadio();
  const [mode, setMode] = useState<Mode>('hold');

  const enabled = connectionState === 'connected' && state != null && role !== 'readonly';
  const ptt = usePtt({ send, tx: state?.tx ?? false, connectionState, enabled });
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
          className={`flex-1 rounded-2xl px-4 py-5 text-lg font-black uppercase tracking-wide text-white shadow-sm transition-colors ${
            ptt.keyed
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-orange-500 hover:bg-orange-600 disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-gray-800 dark:disabled:text-gray-500'
          }`}
          style={{ minHeight: '88px' }}
        >
          {ptt.keyed ? t('stop') : mode === 'latch' ? t('pttLatch') : t('pttHold')}
        </button>

        <button
          type="button"
          onClick={() => {
            if (ptt.keyed) ptt.release();
            setMode((current) => (current === 'hold' ? 'latch' : 'hold'));
          }}
          aria-pressed={mode === 'latch'}
          className={`w-20 shrink-0 rounded-2xl border text-xs font-semibold ${
            mode === 'latch'
              ? 'border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400'
              : 'border-gray-200 text-gray-500 dark:border-gray-700 dark:text-gray-400'
          }`}
          style={{ minHeight: '88px' }}
        >
          {t('latch')}
        </button>
      </div>

      {ptt.cooldown > 0 && (
        <p className="text-sm text-amber-600 dark:text-amber-400" role="status">
          {t('pttRateLimited', { seconds: ptt.cooldown })}
        </p>
      )}

      {ptt.error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-900/30 dark:text-red-300"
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
