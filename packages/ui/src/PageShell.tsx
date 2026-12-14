import type { ReactNode } from 'react';

/**
 * One neutral page background for every content page.
 *
 * Swiss-minimalist rule: no branded gradients behind content. Brand colour is
 * reserved for actions and identity, so the page stays calm in both themes.
 */
export const APP_BACKGROUND_CLASS = 'bg-background';

interface PageShellProps {
  className?: string;
  children: ReactNode;
}

/**
 * PageShell — the standard page frame: full height, column layout and the
 * neutral page background. Immersive pages (GPS) opt out and render their own main.
 *
 * @example
 * <PageShell>
 *   <AppHeader … />
 *   <PageContainer>…</PageContainer>
 * </PageShell>
 */
export default function PageShell({ className = '', children }: PageShellProps) {
  return (
    <main id="main" className={`flex min-h-screen flex-col ${APP_BACKGROUND_CLASS} ${className}`.trim()}>
      {children}
    </main>
  );
}
