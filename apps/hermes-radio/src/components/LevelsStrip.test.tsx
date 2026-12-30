import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../messages/en.json';
import type { RigControl } from '@/lib/rigControls';
import LevelsStrip from './LevelsStrip';

function level(name: string, value: number): RigControl {
  return {
    name,
    kind: 'level',
    range: { float: true, min: 0, max: 1, step: 0.01 },
    settable: true,
    value,
  };
}

const noop = () => {};
const noopAsync = async () => {};

function mount(overrides: Partial<Parameters<typeof LevelsStrip>[0]> = {}) {
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <LevelsStrip
        power={null}
        af={undefined}
        rf={undefined}
        browserVolume={1}
        onSetPower={vi.fn()}
        onSetLevel={noop}
        onCommitLevel={noop}
        onSetBrowserVolume={noop}
        {...overrides}
      />
    </NextIntlClientProvider>,
  );
}

describe('LevelsStrip', () => {
  it('always shows the browser volume slider', () => {
    mount();
    expect(screen.getByText('Browser volume')).toBeTruthy();
  });

  it('shows station volume (AF) and receive gain (RF) when the rig reports them', () => {
    mount({ af: level('AF', 0.4), rf: level('RF', 0.6) });
    expect(screen.getByText('AF · Radio speaker / headphones')).toBeTruthy();
    expect(screen.getByText('RF · Receive gain')).toBeTruthy();
  });

  it('keeps the AF and RF labels but hides sliders without a valid reading', () => {
    mount({
      af: { ...level('AF', 0.4), unavailable: true },
      rf: { ...level('RF', 0.6), value: null },
    });
    expect(screen.getByText('AF · Radio speaker / headphones')).toBeTruthy();
    expect(screen.getByText('RF · Receive gain')).toBeTruthy();
    expect(screen.queryAllByRole('slider')).toHaveLength(1); // browser volume only
    expect(screen.getByText(messages.radio.rigUnavailable)).toBeTruthy();
  });

  it('shows TX drive only when power is known', () => {
    mount({ power: 30 });
    expect(screen.getByText('RF drive')).toBeTruthy();
  });

  it('omits TX drive when power is unknown', () => {
    mount({ power: null });
    expect(screen.queryByText('RF drive')).toBeNull();
  });

  it('omits AF and RF cards when the rig does not report them', () => {
    mount();
    expect(screen.queryByText('AF · Radio speaker / headphones')).toBeNull();
    expect(screen.queryByText('RF · Receive gain')).toBeNull();
  });
});
