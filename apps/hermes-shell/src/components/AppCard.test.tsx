import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import AppCard from './AppCard';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('lucide-react', () => ({
  ArrowRight: () => <span data-testid="icon-arrow-right" />,
}));

describe('AppCard', () => {
  it('renders a linked card with its title, description and action', () => {
    render(
      <AppCard
        href="http://localhost:4001/"
        title="HERMES GPS"
        description="View real-time position and offline maps"
        actionLabel="Open"
        icon={<span data-testid="icon-map" />}
      />,
    );

    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('http://localhost:4001/');
    expect(screen.getByText('HERMES GPS')).toBeTruthy();
    expect(screen.getByText('View real-time position and offline maps')).toBeTruthy();
    expect(screen.getByText('Open')).toBeTruthy();
    expect(screen.getByTestId('icon-map')).toBeTruthy();
    expect(screen.getByTestId('icon-arrow-right')).toBeTruthy();
  });
});
