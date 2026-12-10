'use client';

import { useTranslations } from 'next-intl';
import { useAuthGuard } from '@hermes/shared-auth';
import { AppHeader, LoadingSpinner, PageContainer } from '@hermes/ui';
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
      <main className="flex min-h-screen items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-orange-50/60 via-background to-background dark:from-gray-900 dark:via-gray-950 dark:to-gray-950">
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
    </main>
  );
}
