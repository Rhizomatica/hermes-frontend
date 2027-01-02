import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../messages/en.json';
import type { RigControl } from '@/lib/rigControls';
import type { UseRigControlsResult } from '@/hooks/useRigControls';
import RigControlsPanel from './RigControlsPanel';

function level(name: string, value: number): RigControl {
  return {
    name,
    kind: 'level',
    range: { float: true, min: 0, max: 1, step: 0.01 },
    settable: true,
    value,
  };
}

function rigWith(controls: RigControl[]): UseRigControlsResult {
  return {
    controls,
    loading: false,
    unsupported: false,
    error: null,
    set: vi.fn(),
    commit: vi.fn(),
    readRemaining: vi.fn(),
    clearError: vi.fn(),
  };
}

function mount(rig: UseRigControlsResult) {
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <RigControlsPanel rig={rig} />
    </NextIntlClientProvider>,
  );
}

describe('RigControlsPanel', () => {
  it('keeps secondary controls and hides the promoted levels', () => {
    mount(rigWith([
      level('RFPOWER', 0.3),
      level('AF', 0.4),
      level('RF', 0.5),
      level('MICGAIN', 0.2),
    ]));

    expect(screen.getByText('MICGAIN')).toBeTruthy();
    expect(screen.queryByText('AF · Radio speaker / headphones')).toBeNull();
    expect(screen.queryByText('RF · Receive gain')).toBeNull();
  });

  it.each([[95, '+', 100], [5, '−', 0]] as const)(
    'clamps a parameter step from %i at the advertised limit',
    (value, button, expected) => {
      const rig = rigWith([{
        name: 'BACKLIGHT',
        kind: 'parm',
        range: { float: false, min: 0, max: 100, step: 10 },
        settable: true,
        value,
      }]);
      mount(rig);
      fireEvent.click(screen.getByRole('button', { name: 'BACKLIGHT ' + button }));
      expect(rig.set).toHaveBeenCalledWith('BACKLIGHT', expected);
      expect(rig.commit).toHaveBeenCalledWith('BACKLIGHT');
    },
  );

  it('renders nothing when only promoted controls are present', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <RigControlsPanel rig={rigWith([level('AF', 0.4), level('RF', 0.5)])} />
      </NextIntlClientProvider>,
    );

    expect(container.querySelector('section')).toBeNull();
  });
});
