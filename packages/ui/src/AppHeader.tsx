import type { ReactNode } from 'react';
import PageContainer, { type PageWidth } from './PageContainer';
import BackLink from './BackLink';

interface AppHeaderProps {
  /**
   * `brand` is the shell dashboard (logo + station name); `app` is a sub-app
   * page (optional back link + title).
   */
  variant?: 'brand' | 'app';
  /** Defaults to `wide` for brand and `content` for app. */
  width?: PageWidth;
  title?: ReactNode;
  subtitle?: ReactNode;
  logo?: ReactNode;
  backHref?: string;
  backLabel?: string;
  /** Small status element between the title and the actions. */
  status?: ReactNode;
  actions?: ReactNode;
}

/**
 * AppHeader — the sticky, blurred top bar used by every page.
 *
 * @example
 * <AppHeader
 *   variant="app"
 *   backHref={shellUrl}
 *   backLabel={t('back')}
 *   title="HERMES Radio"
 *   status={<ConnectionBadge />}
 *   actions={<LogoutButton />}
 * />
 */
export default function AppHeader({
  variant = 'app',
  width,
  title,
  subtitle,
  logo,
  backHref,
  backLabel,
  status,
  actions,
}: AppHeaderProps) {
  const containerWidth = width ?? (variant === 'brand' ? 'wide' : 'content');

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/70 bg-background/80 backdrop-blur-md dark:border-gray-800">
      <PageContainer
        width={containerWidth}
        paddingY="none"
        className="flex items-center justify-between gap-2 py-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          {backHref && backLabel ? <BackLink href={backHref} label={backLabel} /> : null}
          {logo}
          <div className="flex min-w-0 flex-col leading-tight">
            {title && (
              <h1 className="truncate text-lg font-black tracking-tight text-gray-900 dark:text-white">
                {title}
              </h1>
            )}
            {subtitle && (
              <span className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
                {subtitle}
              </span>
            )}
          </div>
        </div>

        {(status || actions) && (
          <div className="flex shrink-0 items-center gap-1.5">
            {status}
            {actions}
          </div>
        )}
      </PageContainer>
    </header>
  );
}
