'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useAppUrl, useAuth, useAuthGuard, useWebSocket } from '@hermes/shared-auth';
import { ChevronLeft } from 'lucide-react';
import { LoadingSpinner } from '@hermes/ui';
import { useDaemonHealth } from '@/hooks/useDaemonHealth';

const CONNECTION_LABELS = {
  connecting: 'stateConnecting',
  connected: 'stateConnected',
  reconnecting: 'stateReconnecting',
  disconnected: 'stateDisconnected',
} as const;

/**
 * Radio operating page — authenticated home for hermes-radio.
 *
 * Scaffold for the Phase 4 remote radio app: shows the station API health
 * probe and the `hermes.v1` control link state. Tuning, mode, PTT, audio and
 * the spectrum land in the following tasks.
 *
 * @example
 * // Rendered at / on port 4003
 * <RadioPage />
 */
export default function RadioPage() {
  const t = useTranslations('radio');
  const tc = useTranslations('common');
  const user = useAuthGuard();
  const { logout } = useAuth();
  const { connectionState } = useWebSocket();
  const daemon = useDaemonHealth();
  const shellUrl = useAppUrl('shell', '/', '/');

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <Link
            href={shellUrl}
            className="inline-flex items-center rounded-lg px-2 py-2 text-sm text-blue-500 hover:bg-gray-200 dark:hover:bg-gray-700"
            style={{ minHeight: '44px' }}
            aria-label={tc('backToHermes')}
          >
            <ChevronLeft size={18} />
            {tc('backToHermes')}
          </Link>
          <h1 className="text-xl font-bold text-orange-500">{t('title')}</h1>
        </div>
        <button
          onClick={() => void logout()}
          className="rounded-lg px-3 py-2 text-sm font-medium text-foreground/60 hover:text-red-500"
          style={{ minHeight: '44px' }}
        >
          {t('logout')}
        </button>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
        <div>
          <h2 className="text-lg font-semibold">{t('placeholder')}</h2>
          <p className="mt-1 max-w-md text-sm text-foreground/60">
            {t('placeholderDetail')}
          </p>
        </div>

        <dl className="grid w-full max-w-sm grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-gray-200 p-4 text-left text-sm dark:border-gray-700">
          <dt className="text-foreground/60">{t('daemon')}</dt>
          <dd className="font-medium">{t(daemonStatusKey(daemon))}</dd>
          <dt className="text-foreground/60">{t('websocket')}</dt>
          <dd className="font-medium">{t(CONNECTION_LABELS[connectionState])}</dd>
        </dl>
      </section>
    </main>
  );
}

function daemonStatusKey(state: ReturnType<typeof useDaemonHealth>): string {
  if (state === 'loading') return 'statusLoading';
  return state === 'ok' ? 'statusOk' : 'statusError';
}
