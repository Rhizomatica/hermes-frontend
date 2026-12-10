import type { ReactNode } from 'react';
import PageContainer from './PageContainer';
import { APP_BACKGROUND_CLASS } from './PageShell';

/**
 * AuthLayout — the login/authentication frame: centered, branded gradient and
 * the `auth` width. Keeps the login page free of layout markup.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main
      className={`flex min-h-screen flex-col items-center justify-center ${APP_BACKGROUND_CLASS} p-4`}
    >
      <PageContainer width="auth" paddingY="none" paddingX={false}>
        {children}
      </PageContainer>
    </main>
  );
}
