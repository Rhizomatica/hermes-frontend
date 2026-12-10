import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import StationStatusCard from './StationStatusCard';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const messages: Record<string, string> = {
  'home.stationOverview': 'Station overview',
  'home.linkConnected': 'Link online',
  'home.linkConnecting': 'Connecting',
  'home.linkReconnecting': 'Reconnecting',
  'home.linkDisconnected': 'Link offline',
  'radio.na': 'N/A',
  'radio.frequency': 'Frequency',
  'radio.mode': 'Mode',
  'radio.power': 'Power',
  'radio.uptime': 'Uptime',
  'radio.tx': 'Transmitting',
  'radio.rx': 'Receiving',
  'user.profile': 'Profile',
};

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: (namespace: string) => (key: string) =>
    messages[`${namespace}.${key}`] ?? `${namespace}.${key}`,
}));

describe('StationStatusCard', () => {
  it('renders station identity, link state and live telemetry', () => {
    render(
      <StationStatusCard
        stationName="pu2uit-3"
        callsign="PU2UIT"
        domain="hermes.radio"
        version="1.4.2"
        uptime={3_600}
        lastFixAt={null}
        onRefresh={vi.fn()}
        refreshing={false}
        radio={{ tx: false, frequency: 7_100_000, mode: 'USB', power: 50 }}
        connectionState="connected"
        user={{ name: 'Station Operator', initials: 'SO' }}
        profileHref="/profile"
      />,
    );

    expect(screen.getByRole('heading', { name: 'PU2UIT' })).toBeTruthy();
    expect(screen.getByText('pu2uit-3 · hermes.radio')).toBeTruthy();
    expect(screen.getByText('Link online')).toBeTruthy();
    expect(screen.getByText('Receiving')).toBeTruthy();
    expect(screen.getByText('7.100 MHz')).toBeTruthy();
    expect(screen.getByText('USB')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByText('Uptime 1h 0m')).toBeTruthy();
    expect(screen.getByText('v1.4.2')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Profile' }).getAttribute('href')).toBe(
      '/profile',
    );
  });

  it('exposes a refresh action', () => {
    const onRefresh = vi.fn();
    render(
      <StationStatusCard
        stationName="pu2uit-3"
        callsign="PU2UIT"
        domain={null}
        version={null}
        uptime={null}
        lastFixAt={null}
        radio={null}
        connectionState="connected"
        user={{ name: 'Operator', initials: 'OP' }}
        profileHref="/profile"
        onRefresh={onRefresh}
        refreshing={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('shows a warning link while reconnecting and N/A for unknown readings', () => {
    render(
      <StationStatusCard
        stationName={null}
        callsign={null}
        domain={null}
        version={null}
        uptime={null}
        lastFixAt={null}
        onRefresh={vi.fn()}
        refreshing={false}
        radio={null}
        connectionState="reconnecting"
        user={{ name: 'Operator', initials: 'OP' }}
        profileHref="/profile"
      />,
    );

    expect(screen.getByText('Reconnecting')).toBeTruthy();
    expect(screen.getAllByText('N/A').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByRole('heading', { name: 'N/A' })).toBeTruthy();
  });

  it('uses the transmitting state for radio activity', () => {
    render(
      <StationStatusCard
        stationName="pu2uit-3"
        callsign="PU2UIT"
        domain={null}
        version={null}
        uptime={0}
        lastFixAt={null}
        onRefresh={vi.fn()}
        refreshing={false}
        radio={{ tx: true, frequency: 3_700_000, mode: 'LSB', power: 100 }}
        connectionState="disconnected"
        user={{ name: 'Operator', initials: 'OP' }}
        profileHref="/profile"
      />,
    );

    expect(screen.getByText('Transmitting')).toBeTruthy();
    expect(screen.getByText('Link offline')).toBeTruthy();
    expect(screen.getByText('Uptime 0m')).toBeTruthy();
  });
});
