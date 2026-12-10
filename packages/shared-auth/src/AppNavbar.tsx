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

const NAVBAR_ITEM =
  'flex h-touch w-touch shrink-0 items-center justify-center rounded-full p-0 text-sm font-semibold text-gray-500 transition-colors hover:bg-orange-50 hover:text-orange-600 active:bg-orange-100 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-orange-500/10 dark:hover:text-orange-400 dark:active:bg-orange-500/20';

interface NavbarButtonProps {
  /** Accessible name, also used as the tooltip. */
  label: string;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
}

/**
 * NavbarButton — the one button style for navbar controls and custom actions.
 * Use it for extra actions so their hover stays identical to the defaults.
 */
export function NavbarButton({ label, onClick, className = '', children }: NavbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`${NAVBAR_ITEM} ${className}`.trim()}
    >
      {children}
    </button>
  );
}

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
        <NavbarButton label={t('themeToggle')} onClick={toggle}>
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </NavbarButton>
      )}
      {showLocaleToggle && (
        <NavbarButton label={t('localeToggle')} onClick={() => setLocale(nextLocale)}>
          {nextLocale.toUpperCase()}
        </NavbarButton>
      )}
      {showLogout && (
        <NavbarButton
          label={t('logout')}
          onClick={() => {
            if (onLogout) onLogout();
            else void logout();
          }}
        >
          <LogOut className="h-5 w-5" />
        </NavbarButton>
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
