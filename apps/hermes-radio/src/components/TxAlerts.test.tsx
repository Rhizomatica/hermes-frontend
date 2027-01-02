import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import type { RadioState } from '@hermes/api';
import messages from '../../messages/en.json';
import TxAlerts from './TxAlerts';

function banner(overrides: Partial<RadioState>) {
  const state: RadioState = {
    backend: 'sbitx', active_profile: 0, frequency_hz: 7_100_000, mode: 'USB', tx: true,
    ...overrides,
  };
  return (
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <TxAlerts state={state} />
    </NextIntlClientProvider>
  );
}

describe('transmit warnings', () => {
  it('only shows flags set by the daemon and changes the label in RX', () => {
    const { rerender } = render(banner({}));
    expect(screen.queryByRole('alert')).toBeNull();

    rerender(banner({ power_alert: true }));
    expect(screen.getByRole('alert').textContent).toBe('TX active · Power limit exceeded');

    rerender(banner({ meter_alert: true }));
    expect(screen.getByRole('alert').textContent).toBe('TX active · Power or SWR readings failed');

    rerender(banner({ tx: false, power_alert: true, meter_alert: true }));
    expect(screen.getByRole('alert').textContent).toBe('Last TX · Power limit exceeded · Power or SWR readings failed');
    expect(screen.queryByRole('button')).toBeNull();

    rerender(banner({ power_alert: false, meter_alert: false }));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
