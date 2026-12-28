import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../messages/en.json';
import type { RigControl } from '@/lib/rigControls';
import type { UseRigControlsResult } from '@/hooks/useRigControls';
import RigControlsPanel from './RigControlsPanel';

function level(name: string, value: number, core = false): RigControl {
  return {
    name,
    kind: 'level',
    range: { float: true, min: 0, max: 1, step: 0.01 },
    settable: true,
    value,
    core,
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
      level('RFPOWER', 0.3, true),
      level('AF', 0.4, true),
      level('RF', 0.5, true),
      level('MICGAIN', 0.2, true),
    ]));

    expect(screen.getByText('MICGAIN')).toBeTruthy();
    expect(screen.queryByText('AF · Radio speaker / headphones')).toBeNull();
    expect(screen.queryByText('RF · Receive gain')).toBeNull();
  });

  it('renders nothing when only promoted controls are present', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <RigControlsPanel rig={rigWith([level('AF', 0.4, true), level('RF', 0.5, true)])} />
      </NextIntlClientProvider>,
    );

    expect(container.querySelector('section')).toBeNull();
  });
});
