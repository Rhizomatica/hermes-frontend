'use client';

import type { ReactNode } from 'react';
import type { RadioState } from '@hermes/api';
import { useTranslations } from 'next-intl';
import { Activity, Radio, Waves, Zap } from 'lucide-react';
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
  icon,
}: {
  label: string;
  value: string;
  tone?: 'tx' | 'rx' | 'protection';
  live?: boolean;
  icon: ReactNode;
}) {
  const toneClass =
    tone === 'tx'
      ? 'text-error'
      : tone === 'rx'
        ? 'text-success'
        : tone === 'protection'
          ? 'text-error'
          : 'text-foreground';

  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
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
          icon={<Radio className="h-3.5 w-3.5" />}
        />
        <Readout label={t('sMeter')} value={formatSMeter(state?.s_meter_db)} icon={<Activity className="h-3.5 w-3.5" />} />
        <Readout label={t('swr')} value={state?.swr != null ? state.swr.toFixed(1) : '—'} icon={<Waves className="h-3.5 w-3.5" />} />
        <Readout label={t('power')} value={state?.power != null ? `${state.power}%` : '—'} icon={<Zap className="h-3.5 w-3.5" />} />
      </section>

      {state?.protection && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-error/40 bg-error-soft px-3 py-2 text-sm text-error"
        >
          <span>{t('protection')}</span>
          {onResetProtection && (
            <button
              type="button"
              onClick={onResetProtection}
              className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90"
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
