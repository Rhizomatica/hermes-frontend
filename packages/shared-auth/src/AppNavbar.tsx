'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { LogOut, Moon, Sun } from 'lucide-react';
import { AppHeader, useTheme, type PageWidth } from '@hermes/ui';
import { useAuth } from './AuthProvider';
import { useLocale } from './LocaleProvider';

interface AppNavbarProps {
  variant?: 'brand' | 'app';
  width?: PageWidth;
  title?: ReactNode;
  subtitle?: ReactNode;
  logo?: ReactNode;
  backHref?: string;
  backLabel?: string;
  status?: ReactNode;

  /** Extra actions shown before the default controls. */
  actions?: ReactNode;
  /** Replace the default controls (theme/locale/logout) entirely. */
  renderActions?: () => ReactNode;

  /** Default: true. */
  showThemeToggle?: boolean;
  /** Default: true. */
  showLocaleToggle?: boolean;
  /** Default: true. */
  showLogout?: boolean;

  /** Override the default `useAuth().logout` behavior. */
  onLogout?: () => void;
}

const ICON_BUTTON =
  'flex h-10 min-h-touch min-w-touch items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100';
const TEXT_BUTTON =
  'flex h-10 min-h-touch items-center justify-center rounded-full px-3 text-sm font-semibold text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100';
const DANGER_BUTTON =
  'flex h-10 min-h-touch min-w-touch items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-900/20 dark:hover:text-red-400';

/**
 * AppNavbar — the shared navigation bar for every app.
 *
 * It renders `AppHeader` with a default control set: dark/light theme,
 * language (en ↔ pt) and logout. Any of them can be hidden, extra actions can
 * be appended, or the whole control area can be replaced with `renderActions`.
 *
 * The navbar calls `useAuth().logout()` by default; the page's `useAuthGuard`
 * then redirects to the shell login. Pass `onLogout` to override.
 *
 * @example
 * <AppNavbar variant="app" backHref={shellUrl} backLabel={t('back')} title="HERMES Radio" />
 */
export function AppNavbar({
  variant = 'app',
  width,
  title,
  subtitle,
  logo,
  backHref,
  backLabel,
  status,
  actions,
  renderActions,
  showThemeToggle = true,
  showLocaleToggle = true,
  showLogout = true,
  onLogout,
}: AppNavbarProps) {
  const t = useTranslations('common');
  const { theme, toggle } = useTheme();
  const { locale, setLocale } = useLocale();
  const { logout } = useAuth();

  const nextLocale = locale === 'en' ? 'pt' : 'en';

  const controls = renderActions ? (
    renderActions()
  ) : (
    <>
      {actions}
      {showThemeToggle && (
        <button
          type="button"
          onClick={toggle}
          aria-label={t('themeToggle')}
          title={t('themeToggle')}
          className={ICON_BUTTON}
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      )}
      {showLocaleToggle && (
        <button
          type="button"
          onClick={() => setLocale(nextLocale)}
          aria-label={t('localeToggle')}
          title={t('localeToggle')}
          className={TEXT_BUTTON}
        >
          {nextLocale.toUpperCase()}
        </button>
      )}
      {showLogout && (
        <button
          type="button"
          onClick={() => {
            if (onLogout) onLogout();
            else void logout();
          }}
          aria-label={t('logout')}
          title={t('logout')}
          className={DANGER_BUTTON}
        >
          <LogOut className="h-5 w-5" />
        </button>
      )}
    </>
  );

  return (
    <AppHeader
      variant={variant}
      width={width}
      title={title}
      subtitle={subtitle}
      logo={logo}
      backHref={backHref}
      backLabel={backLabel}
      status={status}
      actions={controls}
    />
  );
}
