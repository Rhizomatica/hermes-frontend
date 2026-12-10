import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGpsPosition } from './useGpsPosition';

const socket = vi.hoisted(() => ({
  handler: null as ((event: unknown) => void) | null,
  subscribe: vi.fn((_topic: string, handler: (event: unknown) => void) => {
    socket.handler = handler;
    return () => {};
  }),
}));

vi.mock('@hermes/shared-auth', () => ({
  useWebSocket: () => ({ connected: true, subscribe: socket.subscribe }),
}));

const FIXTURE = {
  fix: '3d',
  latitude: -23.55052,
  longitude: -46.633308,
  altitude_m: 760,
  at: '2026-12-10T14:00:00.000Z',
  settings: { logging: true },
};

beforeEach(() => {
  localStorage.clear();
  socket.handler = null;
  socket.subscribe.mockClear();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => FIXTURE }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useGpsPosition', () => {
  it('ignores real GPS snapshots while the dashboard mock flag is active', async () => {
    localStorage.setItem('hermes-mock-gps', '1');
    const { result } = renderHook(() => useGpsPosition());

    await waitFor(() => expect(result.current.position?.latitude).toBe(FIXTURE.latitude));
    expect(socket.subscribe).not.toHaveBeenCalled();

    act(() => {
      socket.handler?.({
        data: {
          change: 'self',
          gps: { ...FIXTURE, latitude: null, longitude: null, fix: 'none' },
        },
      });
    });

    expect(result.current.position?.latitude).toBe(FIXTURE.latitude);
  });

  it('follows the gps topic when mock mode is off', async () => {
    const { result } = renderHook(() => useGpsPosition());

    await waitFor(() => expect(result.current.position?.latitude).toBe(FIXTURE.latitude));
    expect(socket.subscribe).toHaveBeenCalledWith('gps', expect.any(Function));

    act(() => {
      socket.handler?.({
        data: {
          change: 'self',
          gps: { ...FIXTURE, latitude: -30.03, longitude: -51.21 },
        },
      });
    });

    expect(result.current.position?.latitude).toBe(-30.03);
  });
});
