'use client';

import { useTranslations } from 'next-intl';
import {
  AppNavbar,
  useAppUrl,
  useAuthGuard,
  useLocale,
  useWebSocket,
} from '@hermes/shared-auth';
import { MapPin, MessagesSquare, RadioTower, Users } from 'lucide-react';
import { PageContainer, PageShell, LoadingSpinner } from '@hermes/ui';
import AppCard from '@/components/AppCard';
import InfoList from '@/components/InfoList';
import LocationMapCard from '@/components/LocationMapCard';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { useStationInfo } from '@/hooks/useStationInfo';
import { useGpsPosition } from '@/hooks/useGpsPosition';
import { isUserLocale } from '@/lib/userOptions';
import StationStatusCard, { formatUptime } from '@/components/StationStatusCard';

/** Format a user timestamp for the account panel. */
function formatLogin(value: string | null, locale: string): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  } catch {
    return value;
  }
}

/**
 * App selector page — authenticated home screen for hermes-shell.
 */
export default function AppSelector() {
  const t = useTranslations('home');
  const tu = useTranslations('user');
  const tr = useTranslations('radio');
  const tUsers = useTranslations('users');
  const user = useAuthGuard();
  const { locale } = useLocale();
  const radio = useRadioStatus();
  const { connectionState } = useWebSocket();
  const stationInfo = useStationInfo();
  const gps = useGpsPosition();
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
    { label: tu('role'), value: tUsers(`roles.${user.role}`) },
    {
      label: tu('locale'),
      value: isUserLocale(user.locale)
        ? tUsers(`locales.${user.locale}`)
        : user.locale,
    },
    { label: tu('lastLogin'), value: formatLogin(user.last_login_at, locale) },
  ];

  const na = tr('na');

  const hasPosition = gps?.latitude != null && gps.longitude != null;

  const stationLabel = [stationInfo.stationName, stationInfo.callsign]
    .filter(Boolean)
    .join(' · ');

  const stationItems = [
    { label: tr('stationName'), value: stationInfo.stationName ?? na },
    { label: tr('callsign'), value: stationInfo.callsign ?? na },
    { label: tr('domain'), value: stationInfo.domain ?? na },
    { label: tr('version'), value: stationInfo.version ?? na },
    { label: tr('uptime'), value: formatUptime(stationInfo.uptime) ?? na },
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

      <PageContainer paddingY="sm" className="space-y-3">
        <StationStatusCard
          stationName={stationInfo.stationName}
          callsign={stationInfo.callsign}
          domain={stationInfo.domain}
          uptime={stationInfo.uptime}
          radio={radio}
          connectionState={connectionState}
          user={{
            name: user.display_name || user.username,
            initials,
          }}
          profileHref="/profile"
        />

        <section aria-labelledby="applications-heading">
          <h2
            id="applications-heading"
            className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
          >
            {t('applications')}
          </h2>

          {/* App cards: one row at 800 px once the md breakpoint applies. */}
          <div data-testid="app-grid" className="grid grid-cols-2 gap-3 md:grid-cols-4">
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
        </section>

        <div
          className={`grid gap-3 md:grid-cols-2 ${
            hasPosition ? 'lg:grid-cols-3' : ''
          }`}
        >
          {gps?.latitude != null && gps.longitude != null ? (
            <LocationMapCard
              latitude={gps.latitude}
              longitude={gps.longitude}
              fix={gps.fix}
              at={gps.at}
              href={gpsUrl}
              className="self-start md:col-span-2 lg:col-span-1"
            />
          ) : null}
          <InfoList title={tu('title')} items={userItems} stacked />
          <InfoList title={tr('title')} items={stationItems} stacked />
        </div>
      </PageContainer>
    </PageShell>
  );
}
