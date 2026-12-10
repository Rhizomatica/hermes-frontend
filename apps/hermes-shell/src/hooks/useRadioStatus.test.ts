import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useRadioStatus } from './useRadioStatus';

const socket = vi.hoisted(() => ({
  connected: true,
  handler: null as ((event: { data?: unknown }) => void) | null,
  subscribe: vi.fn((_topic: string, cb: (event: { data?: unknown }) => void) => {
    socket.handler = cb;
    return () => {};
  }),
}));

vi.mock('@hermes/shared-auth', () => ({
  useWebSocket: () => ({ connected: socket.connected, subscribe: socket.subscribe }),
}));

beforeEach(() => {
  socket.connected = true;
  socket.handler = null;
  socket.subscribe.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useRadioStatus', () => {
  it('maps radio.state payload fields to RadioStatus', () => {
    const { result } = renderHook(() => useRadioStatus());

    expect(result.current).toBeNull();

    act(() => {
      socket.handler?.({ data: { tx: true, frequency_hz: 7100000, mode: 'USB', power: 50 } });
    });

    expect(result.current).toEqual({
      tx: true,
      frequency: 7100000,
      mode: 'USB',
      power: 50,
    });
  });

  it('maps missing fields to null', () => {
    const { result } = renderHook(() => useRadioStatus());

    act(() => {
      socket.handler?.({ data: {} });
    });

    expect(result.current).toEqual({ tx: null, frequency: null, mode: null, power: null });
  });

  it('loads values from /api/radio/state when the socket is down', async () => {
    socket.connected = false;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ tx: false, frequency_hz: 7080000, mode: 'LSB', power: 30 }),
      }),
    );

    const { result } = renderHook(() => useRadioStatus());

    await waitFor(() => expect(result.current?.frequency).toBe(7080000));
    expect(result.current).toEqual({
      tx: false,
      frequency: 7080000,
      mode: 'LSB',
      power: 30,
    });
    expect(socket.subscribe).not.toHaveBeenCalled();
  });
});
