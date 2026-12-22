'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Power, RotateCcw } from 'lucide-react';
import { ConfirmDialog, ErrorBanner } from '@hermes/ui';

type PowerAction = 'shutdown' | 'reboot';

const ACTION_TITLES: Record<PowerAction, string> = {
  shutdown: 'shutdownTitle',
  reboot: 'rebootTitle',
};

const ACTION_MESSAGES: Record<PowerAction, string> = {
  shutdown: 'shutdownMessage',
  reboot: 'rebootMessage',
};

const ACTION_DONE: Record<PowerAction, string> = {
  shutdown: 'shuttingDown',
  reboot: 'rebooting',
};

/**
 * SystemPowerCard — admin-only power controls for the shell dashboard.
 *
 * Offers "Restart" and "Shut down", each gated behind a confirmation dialog.
 * Both actions POST to the shell's `/api/system/{action}` proxy, which
 * forwards to the daemon's `POST /api/v2/system/{action}`. The daemon is the
 * authority on role and CSRF; this component only renders for admins (the
 * parent hides it otherwise) and surfaces the daemon's error as-is.
 *
 * @example
 * <SystemPowerCard />
 */
export default function SystemPowerCard() {
  const t = useTranslations('power');
  const [confirm, setConfirm] = useState<PowerAction | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<PowerAction | null>(null);

  async function confirmAction() {
    if (!confirm) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/system/${confirm}`, { method: 'POST' });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? t('error'));
        return;
      }
      setDone(confirm);
      setConfirm(null);
    } catch {
      setError(t('error'));
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-label={t('title')}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {t('title')}
          </p>
          <p className="text-xs text-muted-foreground">{t('description')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setDone(null);
              setConfirm('reboot');
            }}
            className="inline-flex min-h-touch items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-brand-soft hover:text-primary"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t('reboot')}
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setDone(null);
              setConfirm('shutdown');
            }}
            className="inline-flex min-h-touch items-center gap-2 rounded-lg border border-error/30 bg-error-soft px-3 py-1.5 text-sm font-medium text-error transition-colors hover:bg-error/10"
          >
            <Power className="h-4 w-4" aria-hidden="true" />
            {t('shutdown')}
          </button>
        </div>
      </div>

      {error && (
        <div className="border-t border-border">
          <ErrorBanner message={error} />
        </div>
      )}

      {done && (
        <p
          className="border-t border-border px-3 py-2 text-sm font-medium text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {t(ACTION_DONE[done])}
        </p>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm ? t(ACTION_TITLES[confirm]) : ''}
        message={confirm ? t(ACTION_MESSAGES[confirm]) : null}
        confirmLabel={confirm ? t(confirm === 'shutdown' ? 'shutdown' : 'reboot') : ''}
        cancelLabel={t('cancel')}
        pending={pending}
        onConfirm={() => void confirmAction()}
        onCancel={() => setConfirm(null)}
      />
    </section>
  );
}
