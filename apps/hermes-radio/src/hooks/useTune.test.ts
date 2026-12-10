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
