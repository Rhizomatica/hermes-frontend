import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import AppHeader from './AppHeader';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('lucide-react', () => ({
  ChevronLeft: () => <span data-testid="icon-back" />,
}));

describe('AppHeader', () => {
  it('renders a back link, title, status and actions', () => {
    render(
      <AppHeader
        variant="app"
        backHref="/shell"
        backLabel="Back"
        title="HERMES Radio"
        status={<span>Connected</span>}
        actions={<button type="button">Logout</button>}
      />,
    );

    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/shell');
    expect(screen.getByRole('heading', { name: 'HERMES Radio' })).toBeTruthy();
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Logout' })).toBeTruthy();
  });

  it('renders the brand variant with a logo and subtitle', () => {
    render(
      <AppHeader
        variant="brand"
        title="HERMES"
        subtitle="PU2UIT · 7.100 MHz"
        logo={<span data-testid="logo" />}
      />,
    );

    expect(screen.getByTestId('logo')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'HERMES' })).toBeTruthy();
    expect(screen.getByText('PU2UIT · 7.100 MHz')).toBeTruthy();
    expect(screen.queryByTestId('icon-back')).toBeNull();
  });

  it('uses the 8px navbar gap rhythm for actions', () => {
    render(<AppHeader title="HERMES" actions={<button type="button">Action</button>} />);

    const container = screen.getByRole('button', { name: 'Action' }).parentElement;
    expect(container?.className).toContain('gap-2');
  });
});
