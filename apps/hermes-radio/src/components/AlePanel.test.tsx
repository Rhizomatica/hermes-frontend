import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import { AleProvider, type AleState } from '@hermes/ale';
import type { WsTopicEvent } from '@hermes/shared-auth';
import messages from '../../messages/en.json';
import AlePanel from './AlePanel';

const socket = vi.hoisted(() => vi.fn());
vi.mock('@hermes/shared-auth', () => ({ useWebSocket: socket }));

function mount(data: Partial<AleState> = {}, role = 'operator') {
  const sendCommand = vi.fn().mockResolvedValue({});
  const handlers = new Map<string, (event: WsTopicEvent) => void>();
  const commands = ['call', 'sound', 'start', 'stop', 'accept', 'reject', 'terminate'];
  socket.mockReturnValue({
    connectionState: 'connected',
    hello: { role, commands: commands.map(c => 'ale.' + c) },
    subscribe: (topic: string, handler: (event: WsTopicEvent) => void) => {
      handlers.set(topic, handler);
      return () => handlers.delete(topic);
    },
    sendCommand,
  });
  render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
    <AleProvider><AlePanel /></AleProvider>
  </NextIntlClientProvider>);
  act(() => handlers.get('ale.state')!({
    topic: 'ale.state', seq: 1, ts: '', snapshot: true,
    data: { running: true, mode: 'listen', state: 'IDLE', ...data },
  }));
  return sendCommand;
}

afterEach(() => vi.restoreAllMocks());

it('shows a disabled daemon without offering actions', () => {
  const send = mount({ running: false, state: 'OFF' });
  fireEvent.click(screen.getByText('Disabled on station'));
  expect(screen.queryByText('Call')).toBeNull();
  expect(send).not.toHaveBeenCalled();
});

it('requires confirmation and sends the selected WALE waveform and voice service', async () => {
  const send = mount();
  fireEvent.click(screen.getByText('ALE'));
  fireEvent.change(screen.getByLabelText('Generation'), { target: { value: '4g' } });
  fireEvent.change(screen.getByLabelText('Waveform'), { target: { value: 'fast' } });
  fireEvent.change(screen.getByLabelText('Station address'), { target: { value: 'abc' } });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(screen.getByText('Call'));
  expect(send).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await act(async () => { fireEvent.click(screen.getByText('Call')); });
  expect(send).toHaveBeenCalledWith('ale.call', {
    to: 'ABC', generation: '4g', waveform: 'fast', handoff: 'voice', voice_mode: 'ssb',
  });
});

it('opens automatically on a 2G incoming call and targets its ID', async () => {
  const send = mount({ state: 'HANDSHAKE', call_waiting: true,
    call: { id: '18', peer: 'ABC', phase: 'ringing', service: 'voice' } });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await act(async () => { fireEvent.click(screen.getByText('Accept')); });
  expect(send).toHaveBeenCalledWith('ale.accept', { call_id: '18' });
});

it('disables call handling for non-operators', () => {
  const send = mount({ state: 'RINGING' }, 'user');
  fireEvent.click(screen.getByText('Accept'));
  expect(send).not.toHaveBeenCalled();
});
