'use client';

import type { RadioState } from '@hermes/api';
import { useTranslations } from 'next-intl';
import { formatSMeter } from '@/lib/radioFormat';

interface StatusStripProps {
  state: RadioState | null;
  onResetProtection?: () => void;
}

function Readout({
  label,
  value,
  tone,
  live,
}: {
  label: string;
  value: string;
  tone?: 'tx' | 'rx' | 'protection';
  live?: boolean;
}) {
  const toneClass =
    tone === 'tx'
      ? 'text-red-600 dark:text-red-400'
      : tone === 'rx'
        ? 'text-green-600 dark:text-green-400'
        : tone === 'protection'
          ? 'text-red-600 dark:text-red-400'
          : 'text-gray-900 dark:text-white';

  return (
    <div className="rounded-xl border border-gray-200/70 bg-white/70 px-3 py-2 dark:border-gray-800 dark:bg-gray-800/60">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400">
        {label}
      </div>
      <div
        className={`truncate font-mono text-lg font-bold tabular-nums ${toneClass}`}
        aria-live={live ? 'polite' : undefined}
      >
        {value}
      </div>
    </div>
  );
}

/**
 * StatusStrip — TX/RX, S-meter, SWR and power from `radio.state`.
 * Missing readings render as an em dash, never as zero.
 */
export default function StatusStrip({ state, onResetProtection }: StatusStripProps) {
  const t = useTranslations('radio');
  const tx = state?.tx;

  return (
    <div className="space-y-2">
      <section aria-label={t('status')} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Readout
          label={t('txRx')}
          value={tx == null ? '—' : tx ? t('tx') : t('rx')}
          tone={tx ? 'tx' : tx === false ? 'rx' : undefined}
          live
        />
        <Readout label={t('sMeter')} value={formatSMeter(state?.s_meter_db)} />
        <Readout label={t('swr')} value={state?.swr != null ? state.swr.toFixed(1) : '—'} />
        <Readout label={t('power')} value={state?.power != null ? `${state.power}%` : '—'} />
      </section>

      {state?.protection && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-900/30 dark:text-red-300"
        >
          <span>{t('protection')}</span>
          {onResetProtection && (
            <button
              type="button"
              onClick={onResetProtection}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              style={{ minHeight: '44px' }}
            >
              {t('resetProtection')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
