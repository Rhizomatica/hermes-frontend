'use client';

import { useTranslations } from 'next-intl';
import { useAuthGuard } from '@hermes/shared-auth';
import { AppHeader, LoadingSpinner, PageContainer, PageShell } from '@hermes/ui';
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
      <AppHeader
        variant="app"
        width="content"
        backHref="/"
        backLabel={tc('backToHermes')}
        title={t('title')}
      />

      <PageContainer width="content" paddingY="md">
        {user.role === 'admin' ? (
          <UsersPanel currentUser={user} />
        ) : (
          <p
            className="rounded-2xl border border-gray-200/70 bg-white/70 p-6 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-800/60 dark:text-gray-300"
            role="alert"
          >
            {t('forbidden')}
          </p>
        )}
      </PageContainer>
    </PageShell>
  );
}
