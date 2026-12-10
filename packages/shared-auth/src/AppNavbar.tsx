'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Check, ChevronDown, Languages, LogOut, Moon, Sun } from 'lucide-react';
import { AppHeader, useTheme, type PageWidth } from '@hermes/ui';
import { useAuth } from './AuthProvider';
import { useLocale } from './LocaleProvider';
import { LOCALES, LOCALE_LABELS } from './locale';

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
  'flex h-touch w-touch shrink-0 items-center justify-center rounded-full p-0 text-sm font-semibold text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground active:bg-brand-soft active:text-primary disabled:opacity-40';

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
 * language (a dropdown over the locales in `LOCALES`) and logout. Any of them
 * can be hidden, extra actions can be appended, or the whole control area can
 * be replaced with `renderActions`.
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

  const [localeOpen, setLocaleOpen] = useState(false);
  const localeMenuRef = useRef<HTMLDivElement>(null);

  // Close the language menu on outside click or Escape.
  useEffect(() => {
    if (!localeOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (localeMenuRef.current && !localeMenuRef.current.contains(event.target as Node)) {
        setLocaleOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setLocaleOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [localeOpen]);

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
        <div ref={localeMenuRef} className="relative">
          <NavbarButton
            label={t('localeToggle')}
            onClick={() => setLocaleOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={localeOpen}
          >
            <Languages className="h-5 w-5" aria-hidden="true" />
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </NavbarButton>
          {localeOpen && (
            <div
              role="menu"
              aria-label={t('localeToggle')}
              className="absolute right-0 top-full z-50 mt-1 min-w-40 overflow-hidden rounded-lg border border-border bg-card py-1 shadow-lg"
            >
              {LOCALES.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setLocale(option);
                    setLocaleOpen(false);
                  }}
                  aria-current={option === locale ? 'true' : undefined}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-elevated"
                >
                  <span>{LOCALE_LABELS[option]}</span>
                  {option === locale && <Check className="h-4 w-4 text-primary" aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
        </div>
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
