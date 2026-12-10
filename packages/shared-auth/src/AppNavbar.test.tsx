import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AppNavbar, NavbarButton } from './AppNavbar';

const state = vi.hoisted(() => ({
  theme: 'light' as 'light' | 'dark',
  toggle: vi.fn(),
  locale: 'en' as 'en' | 'pt' | 'es',
  setLocale: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('@hermes/ui', () => ({
  AppHeader: ({
    title,
    status,
    actions,
  }: {
    title?: ReactNode;
    status?: ReactNode;
    actions?: ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      {status}
      <div>{actions}</div>
    </header>
  ),
  useTheme: () => ({ theme: state.theme, toggle: state.toggle }),
}));

vi.mock('./AuthProvider', () => ({
  useAuth: () => ({ logout: state.logout }),
}));

vi.mock('./LocaleProvider', () => ({
  useLocale: () => ({ locale: state.locale, setLocale: state.setLocale }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('lucide-react', () => ({
  Sun: () => <span data-testid="icon-sun" />,
  Moon: () => <span data-testid="icon-moon" />,
  LogOut: () => <span data-testid="icon-logout" />,
  Languages: () => <span data-testid="icon-languages" />,
  ChevronDown: () => <span data-testid="icon-chevron-down" />,
  Check: () => <span data-testid="icon-check" />,
}));

beforeEach(() => {
  state.theme = 'light';
  state.locale = 'en';
  state.toggle.mockReset();
  state.setLocale.mockReset();
  state.logout.mockReset();
});

describe('AppNavbar', () => {
  it('renders theme, language and logout controls by default', () => {
    render(<AppNavbar title="HERMES Radio" />);

    expect(screen.getByRole('heading', { name: 'HERMES Radio' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'themeToggle' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'localeToggle' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'logout' })).toBeTruthy();
    expect(screen.getByTestId('icon-moon')).toBeTruthy();
  });

  it('wires the default controls', () => {
    render(<AppNavbar />);

    fireEvent.click(screen.getByRole('button', { name: 'themeToggle' }));
    fireEvent.click(screen.getByRole('button', { name: 'localeToggle' }));
    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    expect(state.toggle).toHaveBeenCalledTimes(1);
    expect(state.logout).toHaveBeenCalledTimes(1);
    // Opening the language menu does not switch the locale by itself.
    expect(state.setLocale).not.toHaveBeenCalled();
  });

  it('switches the locale from the language dropdown', () => {
    render(<AppNavbar />);

    fireEvent.click(screen.getByRole('button', { name: 'localeToggle' }));
    expect(screen.getByRole('menu')).toBeTruthy();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Português' }));
    expect(state.setLocale).toHaveBeenCalledWith('pt');
  });

  it('marks the active locale and lists every language', () => {
    state.locale = 'es';
    render(<AppNavbar />);

    fireEvent.click(screen.getByRole('button', { name: 'localeToggle' }));

    expect(screen.getByRole('menuitem', { name: 'English' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Português' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Español' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Español' }).getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it('uses the sun icon in dark mode', () => {
    state.theme = 'dark';
    render(<AppNavbar />);
    expect(screen.getByTestId('icon-sun')).toBeTruthy();
  });

  it('hides individual controls', () => {
    render(
      <AppNavbar showThemeToggle={false} showLocaleToggle={false} showLogout={false} />,
    );

    expect(screen.queryByRole('button', { name: 'themeToggle' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'localeToggle' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'logout' })).toBeNull();
  });

  it('appends custom actions before the defaults', () => {
    render(<AppNavbar actions={<button type="button">Refresh</button>} />);

    expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'logout' })).toBeTruthy();
  });

  it('replaces the defaults with renderActions', () => {
    render(
      <AppNavbar
        renderActions={() => <button type="button">Custom only</button>}
      />,
    );

    expect(screen.getByRole('button', { name: 'Custom only' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'logout' })).toBeNull();
  });

  it('uses onLogout when provided', () => {
    const onLogout = vi.fn();
    render(<AppNavbar onLogout={onLogout} />);

    fireEvent.click(screen.getByRole('button', { name: 'logout' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(state.logout).not.toHaveBeenCalled();
  });

  it('uses the shared neutral navbar hover with a fixed 44px circle', () => {
    render(<NavbarButton label="Refresh">R</NavbarButton>);

    const button = screen.getByRole('button', { name: 'Refresh' });
    expect(button.className).toContain('h-touch');
    expect(button.className).toContain('w-touch');
    expect(button.className).toContain('rounded-full');
    expect(button.className).toContain('hover:bg-elevated');
    expect(button.className).toContain('text-muted-foreground');
    expect(button.className).not.toContain('hover:bg-gray-100');
    expect(button.className).not.toContain('hover:bg-orange-50');
  });
});
