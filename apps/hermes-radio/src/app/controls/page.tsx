'use client';

import { useTranslations } from 'next-intl';
import { AppNavbar, useAppUrl, useAuthGuard, useWebSocket } from '@hermes/shared-auth';
import { ErrorBanner, LoadingSpinner, PageContainer, PageShell } from '@hermes/ui';
import { useRadio } from '@/providers/RadioProvider';
import { useRigControls } from '@/hooks/useRigControls';
import ControlsSheet from '@/components/ControlsSheet';

/**
 * Controls — the full rig-control sheet, built from the live discovery in
 * `useRigControls` (no `rig.controls` command yet). Read-only roles see the
 * note only: without the daemon's capability command they cannot probe the
 * controls (`rig.get`/`rig.watch` are operator-only).
 */
export default function ControlsPage() {
  const t = useTranslations('radio');
  const tc = useTranslations('common');
  const user = useAuthGuard();
  const backHref = useAppUrl('shell', '/', '/');
  const { connectionState, role, send } = useRadio();
  const { subscribe } = useWebSocket();

  const readonly = role === 'readonly';
  const connected = connectionState === 'connected';
  const rig = useRigControls({
    send,
    subscribe,
    connectionState,
    enabled: connected && !readonly,
  });

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  return (
    <PageShell className="h-screen min-h-0 overflow-hidden">
      <AppNavbar
        variant="app"
        backHref={backHref}
        backLabel={tc('backToHermes')}
        title={t('rigControls')}
      />

      <PageContainer paddingY="sm" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {readonly && (
          <p className="rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
            {t('readOnly')}
          </p>
        )}
        {!connected && (
          <p className="rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
            {t('disconnectedHint')}
          </p>
        )}
        {rig.error && <ErrorBanner message={rig.error} />}

        {rig.loading && (
          <div className="flex justify-center py-4">
            <LoadingSpinner label={t('loading')} />
          </div>
        )}

        {!rig.loading && rig.unsupported && !readonly && (
          <p className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
            {t('rigUnsupported')}
          </p>
        )}

        {!rig.loading && !rig.unsupported && rig.controls.length > 0 && (
          <ControlsSheet
            controls={rig.controls}
            disabled={readonly || !connected}
            onSet={rig.set}
            onCommit={rig.commit}
          />
        )}

        {!rig.loading && !rig.unsupported && rig.controls.length === 0 && !readonly && (
          <p className="text-sm text-muted-foreground">{t('noControls')}</p>
        )}
      </PageContainer>
    </PageShell>
  );
}
