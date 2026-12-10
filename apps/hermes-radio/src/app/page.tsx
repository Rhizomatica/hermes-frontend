'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppNavbar, useAppUrl, useAuthGuard } from '@hermes/shared-auth';
import { ErrorBanner, LoadingSpinner, PageContainer, PageShell } from '@hermes/ui';
import { useRadio } from '@/providers/RadioProvider';
import { useTune } from '@/hooks/useTune';
import StatusStrip from '@/components/StatusStrip';
import VfoDial from '@/components/VfoDial';
import BandModeBar from '@/components/BandModeBar';
import ProfilePicker from '@/components/ProfilePicker';
import PttButton from '@/components/PttButton';

const CONNECTION_LABELS = {
  connecting: 'stateConnecting',
  connected: 'stateConnected',
  reconnecting: 'stateReconnecting',
  disconnected: 'stateDisconnected',
} as const;

/**
 * Radio operating page — tune, mode, profile, PTT and status over `hermes.v1`.
 * Control-only v1: audio over WebRTC lands in the next phase.
 */
export default function RadioPage() {
  const t = useTranslations('radio');
  const tc = useTranslations('common');
  const user = useAuthGuard();
  const shellUrl = useAppUrl('shell', '/', '/');
  const {
    state,
    profiles,
    settings,
    connectionState,
    role,
    loading,
    error: loadError,
    refresh,
    send,
  } = useRadio();

  const tune = useTune({ send, state });
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const stepHz = selectedStep ?? settings?.step_hz ?? 1_000;
  const [actionError, setActionError] = useState<string | null>(null);

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  const readonly = role === 'readonly';
  const disconnected = connectionState !== 'connected';
  const disabled = readonly || disconnected || state == null;

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  return (
    <PageShell className="h-screen min-h-0 overflow-hidden">
      <AppNavbar
        variant="app"
        backHref={shellUrl}
        backLabel={tc('backToHermes')}
        title={t('title')}
        status={
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              connectionState === 'connected'
                ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
            }`}
            aria-live="polite"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connectionState === 'connected' ? 'bg-green-500' : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
            {t(CONNECTION_LABELS[connectionState])}
          </span>
        }
      />

      <PageContainer paddingY="sm" className="flex min-h-0 flex-1 flex-col gap-3">
        {/* Tuning and status scroll; PTT stays pinned in the thumb zone. */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          {readonly && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-900/30 dark:text-amber-300">
              {t('readOnly')}
            </p>
          )}
          {disconnected && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-900/30 dark:text-amber-300">
              {t('disconnectedHint')}
            </p>
          )}
          {loading && state == null && (
            <div className="flex justify-center py-4">
              <LoadingSpinner label={t('loading')} />
            </div>
          )}
          {loadError && <ErrorBanner message={loadError} />}
          {actionError && <ErrorBanner message={actionError} />}
          {tune.error && <ErrorBanner message={tune.error} />}

          <StatusStrip
            state={state}
            onResetProtection={
              disabled ? undefined : () => void run(() => send('radio.reset_protection'))
            }
          />

          <VfoDial
            frequency={tune.frequency}
            stepHz={stepHz}
            disabled={disabled}
            onStep={tune.step}
            onSet={(hz) => void tune.setFrequency(hz)}
            onStepChange={setSelectedStep}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <BandModeBar
              mode={state?.mode ?? null}
              disabled={disabled}
              onSelect={(mode) => void run(() => send('radio.set', { mode }))}
            />
            <ProfilePicker
              profiles={profiles}
              activeProfile={state?.active_profile ?? null}
              disabled={disabled}
              onSelect={(profile) =>
                void run(() => send('radio.select_profile', { profile }))
              }
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={refresh}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-foreground/70 hover:text-orange-800 dark:hover:text-orange-400"
              style={{ minHeight: '44px' }}
            >
              {t('refresh')}
            </button>
          </div>
        </div>

        <div className="shrink-0 border-t border-gray-200 pt-3 dark:border-gray-700">
          <PttButton />
        </div>
      </PageContainer>
    </PageShell>
  );
}
