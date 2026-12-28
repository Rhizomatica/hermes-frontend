import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import type { RadioState } from '@hermes/api';
import messages from '../../messages/en.json';
import VoiceSelector from './VoiceSelector';

const station: RadioState = {
  backend: 'sbitx', active_profile: 1, frequency_hz: 7050000, mode: 'USB',
  digital_voice: true, tx: false,
};

function mount(state = station) {
  const change = vi.fn();
  render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
    <VoiceSelector state={state} disabled={false} onSelect={change} />
  </NextIntlClientProvider>);
  return change;
}

afterEach(() => vi.unstubAllGlobals());

it('shows RADEv2 on USB and requests analog speech explicitly', () => {
  const change = mount();
  const select = screen.getByRole('combobox', { name: 'Voice' });
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('RADEv2');
  fireEvent.change(select, { target: { value: 'analog' } });
  expect(change).toHaveBeenCalledWith(false);
});

it('offers the configured digital codec without changing it', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ codec: 'DSTAR' }) }));
  const change = mount({ ...station, digital_voice: false });
  await waitFor(() => expect(screen.getByText('D-STAR')).toBeTruthy());
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('SSB');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'digital' } });
  expect(change).toHaveBeenCalledWith(true);
});

it('recognizes D-STAR by mode and locks the selector during TX', () => {
  mount({ ...station, digital_voice: false, mode: 'DSTAR', tx: true });
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('D-STAR');
  expect((screen.getByRole('combobox') as HTMLSelectElement).disabled).toBe(true);
});
