'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Activity, Clock3, Radio, RefreshCw, UserRound, Zap } from 'lucide-react';
import type { RadioStatus } from '@hermes/api';
import type { WebSocketState } from '@hermes/shared-auth';

export interface StationStatusCardProps {
  stationName: string | null;
  callsign: string | null;
  domain: string | null;
  version: string | null;
  uptime: number | null;
  lastFixAt: string | null;
  radio: RadioStatus | null;
  onRefresh: () => void;
  refreshing: boolean;
  connectionState: WebSocketState;
  user: { name: string; initials: string };
  profileHref: string;
}

type Tone = 'success' | 'warning' | 'error' | 'neutral';

const LINK_TONE: Record<WebSocketState, Tone> = {
  connected: 'success',
  connecting: 'warning',
  reconnecting: 'warning',
  disconnected: 'error',
};

const TONE_CLASS: Record<Tone, string> = {
  success: 'border-success/30 bg-success-soft text-success',
  warning: 'border-warning/30 bg-warning-soft text-warning',
  error: 'border-error/30 bg-error-soft text-error',
  neutral: 'border-border bg-elevated text-muted-foreground',
};

/** Compact seconds → `2d 3h` / `45m` label. */
function formatFixTime(value: string | null, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return null;
  }
}

export function formatUptime(value: number | null): string | null {
  if (value == null) return null;
  const totalSeconds = Math.max(0, Math.floor(value));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${TONE_CLASS[tone]}`}
      aria-live="polite"
    >
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}

function Metric({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 px-3 py-2 sm:border-l sm:border-border sm:first:border-l-0">
      <span className="shrink-0 text-muted-foreground" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </dt>
        <dd className="truncate text-sm font-semibold tabular-nums text-foreground">
          {value}
        </dd>
      </div>
    </div>
  );
}

/**
 * StationStatusCard — the dashboard header: station identity, live link and
 * radio state, and the four telemetry values the shell already subscribes to.
 *
 * Every value falls back to the translated "N/A" rather than showing a zero or
 * an invented reading.
 */
export default function StationStatusCard({
  stationName,
  callsign,
  domain,
  version,
  uptime,
  lastFixAt,
  radio,
  onRefresh,
  refreshing,
  connectionState,
  user,
  profileHref,
}: StationStatusCardProps) {
  const t = useTranslations('home');
  const tr = useTranslations('radio');
  const tu = useTranslations('user');
  const locale = useLocale();

  const linkLabel: Record<WebSocketState, string> = {
    connected: t('linkConnected'),
    connecting: t('linkConnecting'),
    reconnecting: t('linkReconnecting'),
    disconnected: t('linkDisconnected'),
  };

  const na = tr('na');
  const identity = callsign ?? stationName ?? na;
  const secondary = [stationName, domain].filter(Boolean).join(' · ') || na;
  const radioTone: Tone =
    radio?.tx == null ? 'neutral' : radio.tx ? 'error' : 'success';
  const radioLabel =
    radio?.tx == null ? tr('na') : radio.tx ? tr('tx') : tr('rx');
  const linkTone = LINK_TONE[connectionState];
  const healthStripClass =
    linkTone === 'success'
      ? 'border-border bg-card text-muted-foreground'
      : linkTone === 'error'
        ? 'border-error/30 bg-error-soft text-error'
        : 'border-warning/30 bg-warning-soft text-warning';

  return (
    <section
      aria-label={t('stationOverview')}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {t('stationOverview')}
          </p>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <h2 className="truncate font-mono text-xl font-bold tracking-tight text-foreground">
              {identity}
            </h2>
            <span className="truncate text-xs text-muted-foreground">{secondary}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {radio?.tx != null && <StatusPill label={radioLabel} tone={radioTone} />}
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label={t('refresh')}
            title={t('refresh')}
            className="flex h-touch w-touch shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-muted-foreground transition-colors hover:border-primary/40 hover:bg-brand-soft hover:text-primary disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
          <Link
            href={profileHref}
            aria-label={tu('profile')}
            title={tu('profile')}
            className="flex min-h-touch items-center gap-2 rounded-lg border border-border bg-elevated py-1 pl-1 pr-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-brand-soft hover:text-primary"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground"
              aria-hidden="true"
            >
              {user.initials}
            </span>
            <span className="hidden max-w-[9rem] truncate sm:inline">{user.name}</span>
            <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <dl className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
        <Metric
          label={tr('frequency')}
          value={
            radio?.frequency != null
              ? `${(radio.frequency / 1e6).toFixed(3)} MHz`
              : na
          }
          icon={<Activity className="h-4 w-4" />}
        />
        <Metric label={tr('mode')} value={radio?.mode ?? na} icon={<Radio className="h-4 w-4" />} />
        <Metric
          label={tr('power')}
          value={radio?.power != null ? `${radio.power}%` : na}
          icon={<Zap className="h-4 w-4" />}
        />
        <Metric
          label={tr('lastFix')}
          value={formatFixTime(lastFixAt, locale) ?? na}
          icon={<Clock3 className="h-4 w-4" />}
        />
      </dl>

      <div
        className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-[11px] font-medium ${healthStripClass}`}
        role="status"
        aria-live="polite"
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
          {linkLabel[connectionState]}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {tr('uptime')} {formatUptime(uptime) ?? na}
        </span>
        <span aria-hidden="true">·</span>
        <span>{version ? `v${version}` : na}</span>
      </div>
    </section>
  );
}
