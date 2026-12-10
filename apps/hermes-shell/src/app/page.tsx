'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AppNavbar, useAppUrl, useAuthGuard, useLocale } from '@hermes/shared-auth';
import { MapPin, MessagesSquare, RadioTower, Users, UserRound } from 'lucide-react';
import { PageContainer, PageShell, LoadingSpinner } from '@hermes/ui';
import AppCard from '@/components/AppCard';
import InfoList from '@/components/InfoList';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { useStationInfo } from '@/hooks/useStationInfo';

/** Format a raw uptime value (seconds when numeric) into a compact string. */
function formatUptime(value: number | string | null): string {
  if (value == null) return '—';
  if (typeof value === 'number') {
    const totalSeconds = Math.max(0, Math.floor(value));
    const days = Math.floor(totalSeconds / 86_400);
    const hours = Math.floor((totalSeconds % 86_400) / 3_600);
    const minutes = Math.floor((totalSeconds % 3_600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  }
  return value;
}

/**
 * App selector page — authenticated home screen for hermes-shell.
 */
export default function AppSelector() {
  const t = useTranslations('home');
  const tu = useTranslations('user');
  const tr = useTranslations('radio');
  const user = useAuthGuard();
  const { locale } = useLocale();
  const radio = useRadioStatus();
  const stationInfo = useStationInfo();
  const gpsUrl = useAppUrl('gps', '/', '/gps');
  const radioUrl = useAppUrl('radio', '/', '/radio');
  const chatUrl = useAppUrl('chat', '/', '/chat');
  // The Radio card is on during development and gated in production until the
  // station ships the app on port 4003 (see the radio coexistence plan).
  const radioEnabled =
    process.env.NEXT_PUBLIC_ENABLE_RADIO === 'true' ||
    process.env.NODE_ENV === 'development';
  const chatEnabled =
    process.env.NEXT_PUBLIC_ENABLE_CHAT === 'true' ||
    process.env.NODE_ENV === 'development';

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  const userItems = [
    { label: tu('username'), value: user.username },
    { label: tu('displayName'), value: user.display_name || user.username },
    { label: tu('role'), value: user.role },
    { label: tu('locale'), value: user.locale || locale },
  ];

  const na = tr('na');

  const stationLabel = [stationInfo.stationName, stationInfo.callsign]
    .filter(Boolean)
    .join(' · ');

  const radioItems = [
    { label: tr('stationName'), value: stationInfo.stationName ?? na },
    { label: tr('callsign'), value: stationInfo.callsign ?? na },
    {
      label: tr('frequency'),
      value:
        radio?.frequency != null ? `${(radio.frequency / 1e6).toFixed(3)} MHz` : na,
    },
    { label: tr('mode'), value: radio?.mode ?? na },
    {
      label: tr('status'),
      value:
        radio?.tx == null ? na : (
          <span className="inline-flex items-center gap-2">
            <span
              className={`inline-block h-2 w-2 rounded-full ${radio.tx ? 'bg-error' : 'bg-success'}`}
              aria-hidden="true"
            />
            {radio.tx ? tr('tx') : tr('rx')}
          </span>
        ),
    },
    { label: tr('power'), value: radio?.power != null ? `${radio.power}%` : na },
    { label: tr('domain'), value: stationInfo.domain ?? na },
    { label: tr('version'), value: stationInfo.version ?? na },
    { label: tr('uptime'), value: formatUptime(stationInfo.uptime) },
  ];

  const initials = (user.display_name || user.username)
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <PageShell>
      <AppNavbar
        variant="brand"
        title={t('title')}
        subtitle={stationLabel || t('noStation')}
        logo={
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/logo-hermes-500-wings.png"
            alt={t('title')}
            className="h-12 w-12 shrink-0 object-contain"
          />
        }
      />

      <PageContainer paddingY="sm">
        {/* Greeting hero — compact so all app tiles fit the 800×480 frame. */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-base font-black text-primary-foreground">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {t('welcome')}
              </p>
              <h1 className="truncate text-lg font-bold text-foreground">
                {user.display_name || user.username}
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {user.username}
              </p>
            </div>
          </div>
          <Link href="/profile" className="inline-flex min-h-touch shrink-0 items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-brand-soft hover:text-primary">
            <UserRound className="h-4 w-4" />
            {tu('profile')}
          </Link>
        </section>

        {/* App cards: one row at 800 px once the md breakpoint applies. */}
        <div data-testid="app-grid" className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <AppCard
            href={gpsUrl}
            title={t('gpsViewer')}
            description={t('gpsDescription')}
            icon={<MapPin className="h-7 w-7" />}
            actionLabel={t('open')}
          />

          {radioEnabled && (
            <AppCard
              href={radioUrl}
              title={t('radioApp')}
              description={t('radioAppDescription')}
              icon={<RadioTower className="h-7 w-7" />}
              actionLabel={t('open')}
            />
          )}

          {chatEnabled && (
            <AppCard
              href={chatUrl}
              title={t('chat')}
              description={t('chatDescription')}
              icon={<MessagesSquare className="h-7 w-7" />}
              actionLabel={t('open')}
            />
          )}

          {user.role === 'admin' && (
            <AppCard
              href="/users"
              title={t('users')}
              description={t('usersDescription')}
              icon={<Users className="h-7 w-7" />}
              actionLabel={t('open')}
            />
          )}
        </div>

        {/* User info */}
        <div className="mt-4">
          <InfoList title={tu('title')} items={userItems} />
        </div>

        {/* Radio info */}
        <div className="mt-4">
          <InfoList title={tr('title')} items={radioItems} />
        </div>
      </PageContainer>
    </PageShell>
  );
}
