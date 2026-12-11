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

/**
 * Divider classes for a 2-col (mobile) / 4-col (sm+) meter grid inside one
 * card: vertical dividers between columns and a horizontal divider under the
 * first mobile row.
 */
function dividerFor(index: number): string {
  if (index === 0) return '';
  if (index === 1) return 'border-l border-border';
  if (index === 2) return 'border-t border-border sm:border-t-0 sm:border-l';
  return 'border-l border-t border-border sm:border-t-0';
}

interface ReadoutProps {
  label: string;
  value: string;
  tone?: 'tx' | 'rx';
  live?: boolean;
  icon: ReactNode;
  divider: string;
}

function Readout({ label, value, tone, live, icon, divider }: ReadoutProps) {
  const toneClass = tone === 'tx' ? 'text-error' : tone === 'rx' ? 'text-success' : 'text-foreground';

  return (
    <div className={`flex min-w-0 items-center gap-2 px-3 py-2 ${divider}`}>
      <span className="shrink-0 text-muted-foreground" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </dt>
        <dd
          className={`truncate font-mono text-lg font-bold tabular-nums ${toneClass}`}
          aria-live={live ? 'polite' : undefined}
        >
          {value}
        </dd>
      </div>
    </div>
  );
}

/**
 * StatusStrip — TX/RX, S-meter, SWR and power from `radio.state`, in one card
 * with an internal divider grid. Missing readings render as an em dash, never
 * as zero.
 */
export default function StatusStrip({ state, onResetProtection }: StatusStripProps) {
  const t = useTranslations('radio');
  const tx = state?.tx;

  return (
    <div className="space-y-2">
      <section aria-label={t('status')} className="overflow-hidden rounded-xl border border-border bg-card">
        <dl className="grid grid-cols-2 sm:grid-cols-4">
          <Readout
            label={t('txRx')}
            value={tx == null ? '—' : tx ? t('tx') : t('rx')}
            tone={tx ? 'tx' : tx === false ? 'rx' : undefined}
            live
            icon={<Radio className="h-3.5 w-3.5" />}
            divider={dividerFor(0)}
          />
          <Readout
            label={t('sMeter')}
            value={formatSMeter(state?.s_meter_db)}
            icon={<Activity className="h-3.5 w-3.5" />}
            divider={dividerFor(1)}
          />
          <Readout
            label={t('swr')}
            value={state?.swr != null ? state.swr.toFixed(1) : '—'}
            icon={<Waves className="h-3.5 w-3.5" />}
            divider={dividerFor(2)}
          />
          <Readout
            label={t('power')}
            value={state?.power != null ? `${state.power}%` : '—'}
            icon={<Zap className="h-3.5 w-3.5" />}
            divider={dividerFor(3)}
          />
        </dl>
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
