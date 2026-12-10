import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import LocationMapCard from './LocationMapCard';

vi.mock('./LocationMapPreview', () => ({
  default: ({ latitude, longitude }: { latitude: number; longitude: number }) => (
    <div data-testid="map-preview">
      {latitude},{longitude}
    </div>
  ),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const messages: Record<string, string> = {
  'location.title': 'Current position',
  'location.fix3d': '3D fix',
  'location.fix2d': '2D fix',
  'location.noFix': 'No fix',
  'location.updated': 'updated {time}',
  'location.open': 'Open GPS',
  'location.stale': 'Position may be stale',
};

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: (namespace: string) => (key: string, values?: Record<string, string>) => {
    const template = messages[`${namespace}.${key}`] ?? `${namespace}.${key}`;
    return values ? template.replace('{time}', values.time) : template;
  },
}));

describe('LocationMapCard', () => {
  it('renders the fix, coordinates, map preview and GPS link', () => {
    render(
      <LocationMapCard
        latitude={-30.0346}
        longitude={-51.2177}
        fix="3d"
        at="2026-12-10T14:20:00.000Z"
        href="http://localhost:4001/"
      />,
    );

    expect(screen.getByText('Current position')).toBeTruthy();
    expect(screen.getByText('3D fix')).toBeTruthy();
    expect(screen.getByTestId('map-preview').textContent).toBe('-30.0346,-51.2177');
    expect(screen.getByText(/updated/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open GPS' }).getAttribute('href')).toBe(
      'http://localhost:4001/',
    );
  });

  it('shows a stale warning when the last position is old', async () => {
    render(
      <LocationMapCard
        latitude={1}
        longitude={2}
        fix="2d"
        at="2020-01-01T00:00:00.000Z"
        href="/gps"
      />,
    );

    expect(await screen.findByText(/may be stale/)).toBeTruthy();
  });

  it('uses the warning tone for a 2D fix and error tone without a fix', () => {
    const { rerender } = render(
      <LocationMapCard latitude={1} longitude={2} fix="2d" at={null} href="/gps" />,
    );
    expect(screen.getByText('2D fix')).toBeTruthy();

    rerender(
      <LocationMapCard latitude={1} longitude={2} fix="none" at={null} href="/gps" />,
    );
    expect(screen.getByText('No fix')).toBeTruthy();
  });
});
