import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RadioState } from '@hermes/api';
import { useTune } from './useTune';

const state: RadioState = {
  active_profile: 0,
  tx: false,
  frequency_hz: 7_100_000,
  mode: 'USB',
  backend: 'sbitx',
};

describe('useTune', () => {
  it('shows the pending frequency while the command is in flight', async () => {
    const send = vi.fn(() => new Promise<unknown>(() => {}));
    const { result } = renderHook(() => useTune({ send, state }));

    await act(async () => {
      void result.current.setFrequency(7_101_000);
    });

    expect(result.current.frequency).toBe(7_101_000);
    expect(send).toHaveBeenCalledWith('radio.set', { frequency_hz: 7_101_000 });
  });

  it('clears the pending value once the state confirms it', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const { result, rerender } = renderHook(({ s }) => useTune({ send, state: s }), {
      initialProps: { s: state },
    });

    await act(async () => {
      await result.current.setFrequency(7_102_000);
    });
    expect(result.current.frequency).toBe(7_102_000);

    rerender({ s: { ...state, frequency_hz: 7_102_000 } });
    await waitFor(() => expect(result.current.frequency).toBe(7_102_000));
  });

  it('reverts and reports the error when the command fails', async () => {
    const send = vi.fn().mockRejectedValue(new Error('out_of_range'));
    const { result } = renderHook(() => useTune({ send, state }));

    await act(async () => {
      await result.current.setFrequency(1);
    });

    expect(result.current.frequency).toBe(7_100_000);
    expect(result.current.error).toBe('out_of_range');
  });

  it('steps by the given delta', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useTune({ send, state }));

    await act(async () => {
      result.current.step(-1_000);
    });

    expect(send).toHaveBeenCalledWith('radio.set', { frequency_hz: 7_099_000 });
  });
});

describe('rapid tuning', () => {
  function delayed() {
    const replies: { accept: () => void; reject: (error: Error) => void }[] = [];
    const send = vi.fn(() => new Promise<void>((accept, reject) => replies.push({ accept, reject })));
    const hook = renderHook(({ s }) => useTune({ send, state: s }), {
      initialProps: { s: state as RadioState | null },
    });
    return { ...hook, replies, send };
  }

  it('accumulates a wheel burst before render and skips obsolete writes and readbacks', async () => {
    const { result, rerender, send, replies } = delayed();
    act(() => {
      for (let i = 0; i < 30; i++) result.current.step(1000);
      result.current.step(-100);
    });
    expect(result.current.frequency).toBe(7_129_900);
    expect(send).toHaveBeenCalledTimes(1);
    rerender({ s: { ...state, frequency_hz: 7_101_000 } });
    expect(result.current.frequency).toBe(7_129_900);
    await act(async () => replies[0].accept());
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith('radio.set', { frequency_hz: 7_129_900 });
    await act(async () => replies[1].accept());
    rerender({ s: { ...state, frequency_hz: 7_102_000 } });
    expect(result.current.frequency).toBe(7_129_900);
    rerender({ s: { ...state, frequency_hz: 7_129_900 } });
    rerender({ s: { ...state, frequency_hz: 7_130_000 } });
    expect(result.current.frequency).toBe(7_130_000);
  });

  it('can reverse to the starting frequency before the first reply', async () => {
    const { result, rerender, send, replies } = delayed();
    act(() => {
      result.current.step(1000);
      result.current.step(-1000);
    });
    rerender({ s: { ...state, frequency_hz: 7_101_000 } });
    expect(result.current.frequency).toBe(state.frequency_hz);
    await act(async () => replies[0].accept());
    expect(send).toHaveBeenLastCalledWith('radio.set', { frequency_hz: state.frequency_hz });
  });

  it('keeps new direct entry after a superseded step fails', async () => {
    const { result, replies, send } = delayed();
    act(() => {
      result.current.step(-1000);
      void result.current.setFrequency(11_765_000);
    });
    await act(async () => replies[0].reject(new Error('old error')));
    expect(result.current.error).toBeNull();
    expect(result.current.frequency).toBe(11_765_000);
    expect(send).toHaveBeenLastCalledWith('radio.set', { frequency_hz: 11_765_000 });
    await act(async () => replies[1].reject(new Error('rejected')));
    expect(result.current.frequency).toBe(state.frequency_hz);
    expect(result.current.error).toBe('rejected');
  });

  it.each([null, { ...state, active_profile: 1 }, { ...state, tx: true }])(
    'drops delayed steps on disconnect, profile switch or TX (%o)',
    async (s) => {
      const { result, rerender, send, replies } = delayed();
      act(() => {
        result.current.step(1000);
        result.current.step(1000);
      });
      rerender({ s });
      await act(async () => replies[0].accept());
      expect(result.current.frequency).toBe(s?.frequency_hz ?? null);
      expect(send).toHaveBeenCalledTimes(1);
    },
  );

  it('shows the actual dial if the rig rounded the requested frequency', async () => {
    vi.useFakeTimers();
    try {
      const { result, rerender, replies } = delayed();
      act(() => result.current.step(101));
      await act(async () => replies[0].accept());
      rerender({ s: { ...state, frequency_hz: 7_100_100 } });
      act(() => vi.advanceTimersByTime(1500));
      expect(result.current.frequency).toBe(7_100_100);
    } finally {
      vi.useRealTimers();
    }
  });
});
