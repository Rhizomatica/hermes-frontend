import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AleState } from '@hermes/api';
import { HermesCommandError } from '@hermes/shared-auth';
import { createAleCommands, AleCommandError } from './commands';

const replyState = (overrides: Partial<AleState> = {}): AleState => ({
  running: true,
  mode: 'listen',
  state: 'IDLE',
  ...overrides,
});

describe('createAleCommands', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps call actions bound to the displayed call across a disconnect', async () => {
    const send = vi.fn().mockRejectedValue(new HermesCommandError('not_connected', 'offline', '1'));
    const commands = createAleCommands(send);
    for (const name of ['accept', 'reject', 'terminate'] as const) {
      await expect(commands[name]('42')).rejects.toMatchObject({ code: 'not_connected' });
      expect(send).toHaveBeenLastCalledWith('ale.' + name, { call_id: '42' });
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('maps each command to the right hermes.v1 command and args', async () => {
    const send = vi.fn().mockResolvedValue(replyState());
    const commands = createAleCommands(send);

    await commands.start('scan');
    expect(send).toHaveBeenNthCalledWith(1, 'ale.start', { mode: 'scan' });

    await commands.stop();
    expect(send).toHaveBeenNthCalledWith(2, 'ale.stop', {});

    await commands.call({ to: 'PU2UIT3', amd: 'HELLO' });
    expect(send).toHaveBeenNthCalledWith(3, 'ale.call', { to: 'PU2UIT3', amd: 'HELLO' });

    await commands.accept();
    expect(send).toHaveBeenNthCalledWith(4, 'ale.accept', {});

    await commands.reject();
    expect(send).toHaveBeenNthCalledWith(5, 'ale.reject', {});

    await commands.terminate();
    expect(send).toHaveBeenNthCalledWith(6, 'ale.terminate', {});

    await commands.sound();
    expect(send).toHaveBeenNthCalledWith(7, 'ale.sound', {});

    await commands.sound({ twas: true });
    expect(send).toHaveBeenNthCalledWith(8, 'ale.sound', { twas: true });
  });

  it('resolves with the AleState the daemon replies', async () => {
    const send = vi.fn().mockResolvedValue(replyState({ state: 'LINKED' }));
    const commands = createAleCommands(send);
    await expect(commands.accept()).resolves.toEqual(replyState({ state: 'LINKED' }));
  });

  it('normalizes a WS command error into an AleCommandError', async () => {
    const send = vi.fn().mockRejectedValue(new HermesCommandError('busy', 'ALE is busy', 'id1'));
    const commands = createAleCommands(send);

    await expect(commands.accept()).rejects.toThrow(AleCommandError);
    await expect(commands.accept()).rejects.toMatchObject({ code: 'busy' });
  });

  it('falls back to REST when the socket is not connected', async () => {
    const send = vi
      .fn()
      .mockRejectedValue(new HermesCommandError('not_connected', 'not connected', 'id1'));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => replyState({ state: 'SCANNING' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const commands = createAleCommands(send);
    await expect(commands.start('scan')).resolves.toEqual(replyState({ state: 'SCANNING' }));

    expect(fetchMock).toHaveBeenCalledWith('/api/ale/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'scan' }),
    });
  });

  it('honours a custom REST base path in the fallback', async () => {
    const send = vi
      .fn()
      .mockRejectedValue(new HermesCommandError('not_connected', 'not connected', 'id1'));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => replyState(),
    });
    vi.stubGlobal('fetch', fetchMock);

    const commands = createAleCommands(send, '/custom/ale');
    await commands.stop();

    expect(fetchMock).toHaveBeenCalledWith('/custom/ale/stop', expect.anything());
  });

  it('normalizes a REST Problem into an AleCommandError with code and status', async () => {
    const send = vi
      .fn()
      .mockRejectedValue(new HermesCommandError('not_connected', 'not connected', 'id1'));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ type: 'about:blank', title: 'Busy', status: 409, code: 'busy', detail: 'ALE is busy' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const commands = createAleCommands(send);
    await expect(commands.accept()).rejects.toMatchObject({ code: 'busy', status: 409 });
  });

  it('falls back to the Problem title when there is no detail', async () => {
    const send = vi
      .fn()
      .mockRejectedValue(new HermesCommandError('not_connected', 'not connected', 'id1'));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({ type: 'about:blank', title: 'Not valid', status: 422, code: 'bad_address' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const commands = createAleCommands(send);
    await expect(commands.call({ to: 'x' })).rejects.toMatchObject({
      code: 'bad_address',
      message: 'Not valid',
    });
  });

  it('uses a default message for a Problem without title or detail', async () => {
    const send = vi
      .fn()
      .mockRejectedValue(new HermesCommandError('not_connected', 'not connected', 'id1'));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ code: 'internal' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const commands = createAleCommands(send);
    await expect(commands.accept()).rejects.toMatchObject({
      code: 'internal',
      message: 'ALE command failed',
    });
  });

  it('normalizes a REST failure without a Problem shape', async () => {
    const send = vi
      .fn()
      .mockRejectedValue(new HermesCommandError('not_connected', 'not connected', 'id1'));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ message: 'Internal server error' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const commands = createAleCommands(send);
    await expect(commands.stop()).rejects.toMatchObject({ code: 'unknown', status: 500 });
  });

  it('re-throws a non-command error unchanged', async () => {
    const send = vi.fn().mockRejectedValue(new Error('network failure'));
    const commands = createAleCommands(send);
    await expect(commands.accept()).rejects.toThrow('network failure');
  });
});
