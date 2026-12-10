import type { ReactNode } from 'react';

/** One branded page background for every content page. */
export const APP_BACKGROUND_CLASS =
  'bg-gradient-to-b from-orange-50/60 via-background to-background dark:from-gray-900 dark:via-gray-950 dark:to-gray-950';

interface PageShellProps {
  className?: string;
  children: ReactNode;
}

/**
 * PageShell — the standard page frame: full height, column layout and the
 * branded background. Immersive pages (GPS) opt out and render their own main.
 *
 * @example
 * <PageShell>
 *   <AppHeader … />
 *   <PageContainer>…</PageContainer>
 * </PageShell>
 */
export default function PageShell({ className = '', children }: PageShellProps) {
  return (
    <main className={`flex min-h-screen flex-col ${APP_BACKGROUND_CLASS} ${className}`.trim()}>
      {children}
    </main>
  );
}
