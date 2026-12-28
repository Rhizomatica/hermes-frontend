'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  AppNavbar,
  useAppUrl,
  useAuthGuard,
  useWebSocket,
} from '@hermes/shared-auth';
import { MapPin, MessagesSquare, RadioTower, Users } from 'lucide-react';
import { PageContainer, PageShell, LoadingSpinner } from '@hermes/ui';
import AppCard from '@/components/AppCard';
import LocationMapCard from '@/components/LocationMapCard';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { useStationInfo } from '@/hooks/useStationInfo';
import { useGpsPosition } from '@/hooks/useGpsPosition';
import StationStatusCard from '@/components/StationStatusCard';
import SystemPowerCard from '@/components/SystemPowerCard';

/**
 * App selector page — authenticated home screen for hermes-shell.
 */
export default function AppSelector() {
  const t = useTranslations('home');
  const user = useAuthGuard();
  const radio = useRadioStatus();
  const { connectionState } = useWebSocket();
  const stationInfo = useStationInfo();
  const { position: gps, refresh: refreshGps } = useGpsPosition();
  const [refreshing, setRefreshing] = useState(false);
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

  const hasPosition = gps?.latitude != null && gps.longitude != null;

  const stationLabel = [stationInfo.stationName, stationInfo.callsign]
    .filter(Boolean)
    .join(' · ');

  async function refreshTelemetry() {
    setRefreshing(true);
    try {
      await Promise.all([stationInfo.refresh(), refreshGps()]);
    } finally {
      setRefreshing(false);
    }
  }

  const unavailableApps = [
    !radioEnabled ? t('radioApp') : null,
    !chatEnabled ? t('chat') : null,
  ].filter(Boolean);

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
        subtitle={stationLabel || t(stationInfo.loading ? 'loading' : 'noStation')}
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
          version={stationInfo.version}
          uptime={stationInfo.uptime}
          lastFixAt={gps?.at ?? null}
          onRefresh={() => void refreshTelemetry()}
          refreshing={refreshing}
          radio={radio}
          connectionState={connectionState}
          user={{
            name: user.display_name || user.username,
            initials,
          }}
          profileHref="/profile"
        />

        <div className={`grid gap-3 ${hasPosition ? 'lg:grid-cols-3' : ''}`}>
          <section
            aria-labelledby="applications-heading"
            className={hasPosition ? 'lg:col-span-2' : ''}
          >
            <h2
              id="applications-heading"
              className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
            >
              {t('applications')}
            </h2>

            <div
              data-testid="app-grid"
              className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${
                hasPosition ? 'lg:grid-cols-2' : ''
              }`}
            >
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

            {unavailableApps.length > 0 && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                {t('appsUnavailable', { apps: unavailableApps.join(', ') })}
              </p>
            )}
          </section>

          {gps?.latitude != null && gps.longitude != null ? (
            <LocationMapCard
              latitude={gps.latitude}
              longitude={gps.longitude}
              fix={gps.fix}
              at={gps.at}
              href={gpsUrl}
              className="lg:h-full"
            />
          ) : null}
        </div>

        {user.role === 'admin' && <SystemPowerCard />}
      </PageContainer>
    </PageShell>
  );
}
