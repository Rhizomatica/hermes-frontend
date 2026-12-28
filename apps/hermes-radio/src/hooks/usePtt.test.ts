import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePtt } from './usePtt';

interface Props {
  rxAudioRef?: { current: HTMLAudioElement };
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  tx: boolean;
  connectionState: 'connecting' | 'connected' | 'disconnected' | 'reconnecting';
  enabled?: boolean;
  watchdogMs?: number;
  txConfirmMs?: number;
}

function setup(overrides: Partial<Props> = {}) {
  const send = vi.fn(async (_cmd: string, _args?: unknown): Promise<unknown> => ({}));
  const initial: Props = {
    send,
    tx: false,
    connectionState: 'connected',
    enabled: true,
    watchdogMs: 180_000,
    txConfirmMs: 2_000,
    ...overrides,
  };

  const hook = renderHook((props: Props) => usePtt(props), { initialProps: initial });

  return {
    send,
    unmount: hook.unmount,
    result: hook.result,
    rerender: (patch: Partial<Props>) => hook.rerender({ ...initial, ...patch }),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('usePtt', () => {
  it('mutes the speaker synchronously, before the network reply, and restores it on refusal', async () => {
    const speaker = document.createElement('audio');
    const send = vi.fn(async () => {
      expect(speaker.muted).toBe(true);
      throw new Error('busy');
    });
    const { result } = setup({ send, rxAudioRef: { current: speaker } });
    await act(async () => { await result.current.press(); });
    expect(send).toHaveBeenCalledOnce();
    expect(result.current.error?.message).toBe('busy');
    expect(speaker.muted).toBe(false);
  });

  it('keeps the speaker muted until release and preserves an existing mute', async () => {
    const speaker = document.createElement('audio');
    const { result } = setup({ rxAudioRef: { current: speaker } });
    for (const muted of [false, true]) {
      speaker.muted = muted;
      await act(async () => { await result.current.press(); });
      expect(speaker.muted).toBe(true);
      act(() => result.current.release());
      expect(speaker.muted).toBe(muted);
    }
  });

  it('keys on press and unkeys on release', async () => {
    const { result, send } = setup();

    await act(async () => {
      await result.current.press();
    });
    expect(send).toHaveBeenCalledWith('radio.ptt', { on: true });
    expect(result.current.keyed).toBe(true);

    act(() => result.current.release());
    expect(result.current.keyed).toBe(false);
    expect(send).toHaveBeenLastCalledWith('radio.ptt', { on: false });
  });

  it('stays unkeyed and reports no_ptt', async () => {
    const send = vi.fn(async () => {
      throw Object.assign(new Error('Another operator holds PTT'), { code: 'no_ptt' });
    });
    const { result } = setup({ send });

    await act(async () => {
      await result.current.press();
    });

    expect(result.current.keyed).toBe(false);
    expect(result.current.error).toEqual({
      code: 'no_ptt',
      message: 'Another operator holds PTT',
    });
  });

  it.each(['busy', 'no_ptt'])('expires the %s notice without retrying PTT', async (code) => {
    vi.useFakeTimers();
    const send = vi.fn().mockRejectedValue({ code });
    const { result, rerender } = setup({ send });
    await act(async () => { await result.current.press(); });
    expect(result.current.error?.code).toBe(code);
    act(() => vi.advanceTimersByTime(1_000));
    rerender({ tx: true });
    act(() => vi.advanceTimersByTime(2_000));
    expect(result.current.error).toBeNull();
    expect(send).toHaveBeenCalledOnce();
  });

  it('clears a busy notice as soon as the station returns to RX', async () => {
    const send = vi.fn().mockRejectedValue({ code: 'busy' });
    const { result, rerender } = setup({ send, tx: true });
    await act(async () => { await result.current.press(); });
    expect(result.current.error?.code).toBe('busy');
    rerender({ tx: false });
    await act(async () => {});
    expect(result.current.error).toBeNull();
    expect(send).toHaveBeenCalledOnce();
  });

  it('does not let a previous busy notice clear a newer failure', async () => {
    vi.useFakeTimers();
    const send = vi.fn().mockRejectedValueOnce({ code: 'busy' }).mockRejectedValueOnce({ code: 'unknown' });
    const { result } = setup({ send });
    await act(async () => { await result.current.press(); });
    await act(async () => { await result.current.press(); });
    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current.error?.code).toBe('unknown');
  });

  it('does not retry rate_limited and starts a cooldown', async () => {
    const send = vi
      .fn<(cmd: string, args?: unknown) => Promise<unknown>>()
      .mockRejectedValueOnce(Object.assign(new Error('Too many transmissions'), { code: 'rate_limited' }));
    const { result } = setup({ send });

    await act(async () => {
      await result.current.press();
    });
    expect(result.current.cooldown).toBe(10);
    expect(result.current.canTransmit).toBe(false);

    send.mockClear();
    await act(async () => {
      await result.current.press();
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('handles release that arrives before the key reply', async () => {
    let resolveKey: (value: unknown) => void = () => {};
    const send = vi.fn(
      () => new Promise<unknown>((resolve) => {
        resolveKey = resolve;
      }),
    );
    const { result } = setup({ send });

    let pressed: Promise<void> = Promise.resolve();
    act(() => {
      pressed = result.current.press();
    });
    act(() => result.current.release());

    await act(async () => {
      resolveKey({});
      await pressed;
    });

    expect(result.current.keyed).toBe(false);
    expect(send).toHaveBeenLastCalledWith('radio.ptt', { on: false });
  });

  it('releases when the radio page unmounts', async () => {
    const { result, send, unmount } = setup();
    await act(async () => { await result.current.press(); });
    unmount();
    expect(send).toHaveBeenLastCalledWith('radio.ptt', { on: false });
  });

  it('releases on the watchdog', async () => {
    vi.useFakeTimers();
    const { result, send } = setup({ watchdogMs: 1_000 });

    await act(async () => {
      await result.current.press();
    });
    expect(result.current.keyed).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });

    expect(result.current.keyed).toBe(false);
    expect(send).toHaveBeenLastCalledWith('radio.ptt', { on: false });
  });

  it('releases when the window loses focus', async () => {
    const { result, send } = setup();

    await act(async () => {
      await result.current.press();
    });
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });

    expect(result.current.keyed).toBe(false);
    expect(send).toHaveBeenLastCalledWith('radio.ptt', { on: false });
  });

  it('releases locally, without sending, when the socket drops', async () => {
    const { result, send, rerender } = setup();

    await act(async () => {
      await result.current.press();
    });
    send.mockClear();
    rerender({ connectionState: 'reconnecting' });
    // The socket-loss release runs in a microtask to stay out of the effect body.
    await act(async () => {});

    expect(result.current.keyed).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('reports when the station never keys', async () => {
    vi.useFakeTimers();
    const { result } = setup({ tx: false, txConfirmMs: 500 });

    await act(async () => {
      await result.current.press();
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(result.current.error?.code).toBe('tx_not_confirmed');
    expect(result.current.keyed).toBe(false);
  });

  it('supports latch mode and stops it with toggle', async () => {
    const { result } = setup();

    await act(async () => {
      await result.current.press('latch');
    });
    expect(result.current.keyed).toBe(true);
    expect(result.current.latched).toBe(true);

    act(() => result.current.toggleLatch());
    expect(result.current.keyed).toBe(false);
    expect(result.current.latched).toBe(false);
  });
});
