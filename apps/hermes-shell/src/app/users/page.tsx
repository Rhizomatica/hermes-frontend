'use client';

import { useTranslations } from 'next-intl';
import { AppNavbar, useAuthGuard } from '@hermes/shared-auth';
import { LoadingSpinner, PageContainer, PageShell } from '@hermes/ui';
import UsersPanel from '@/components/users/UsersPanel';

/**
 * Admin user-management page.
 *
 * Non-admins see a forbidden state; the station API still enforces the same
 * rule on every request.
 *
 * @example
 * // Rendered at /users
 * <UsersPage />
 */
export default function UsersPage() {
  const t = useTranslations('users');
  const tc = useTranslations('common');
  const user = useAuthGuard();

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  return (
    <PageShell>
      <AppNavbar
        variant="app"
        width="wide"
        backHref="/"
        backLabel={tc('backToHermes')}
        title={t('title')}
      />

      <PageContainer width="wide">
        {user.role === 'admin' ? (
          <UsersPanel currentUser={user} />
        ) : (
          <p
            className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground"
            role="alert"
          >
            {t('forbidden')}
          </p>
        )}
      </PageContainer>
    </PageShell>
  );
}
