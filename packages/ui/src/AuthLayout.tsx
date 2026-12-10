import type { ReactNode } from 'react';
import PageContainer from './PageContainer';

/**
 * AuthLayout — the login/authentication frame: centered, branded gradient and
 * the `auth` width. Keeps the login page free of layout markup.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-orange-50/60 via-background to-background p-4 dark:from-gray-900 dark:via-gray-950 dark:to-gray-950">
      <PageContainer width="auth" paddingY="none" paddingX={false}>
        {children}
      </PageContainer>
    </main>
  );
}
