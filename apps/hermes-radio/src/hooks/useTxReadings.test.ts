import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RadioState, TxMeter } from '@hermes/api';
import { useTxReadings } from './useTxReadings';

const poll: TxMeter = {
  tx: true, tx_valid: true, tx_epoch: 687464045477, seq: 113, age_ms: 11,
  fresh: true, valid: false, fwd_valid: true, swr_valid: false,
  fwd_unit: 'W', swr_unit: 'ratio', fwd_w: 0, swr: null,
  bridge: { fwd_raw: 34, ref_raw: 0, compensation: 100, fwd_mw: 46, ref_mw: 0 },
};
const tx: RadioState = {
  backend: 'sbitx', active_profile: 0, frequency_hz: 6_978_000, mode: 'USB',
  tx: true, tx_meter: poll, fwd_w: 0, ref_w: null, swr: null,
};
const blank = { forward: '— W', reflected: '— W', swr: '—' };

afterEach(() => vi.useRealTimers());

describe('TX readouts', () => {
  it('shows the low-power estimate even when there is no measurable SWR', () => {
    const { result } = renderHook(() => useTxReadings(tx));
    expect(result.current).toEqual({ ...blank, forward: '≈46 mW' });
  });

  it('expires the same poll in both displays, even if a warning arrives', () => {
    vi.useFakeTimers();
    const valid = { ...poll, fwd_w: 6, swr: 1.2, swr_valid: true, valid: true };
    const initialProps: RadioState = { ...tx, ref_w: 0.1, tx_meter: valid };
    const { result, rerender } = renderHook<ReturnType<typeof useTxReadings>, RadioState | null>(useTxReadings, { initialProps });
    expect(result.current).toEqual({ forward: '6.0 W', reflected: '0.1 W', swr: '1.2' });
    act(() => vi.advanceTimersByTime(200));
    rerender({ ...initialProps, power_alert: true });
    act(() => vi.advanceTimersByTime(89));
    expect(result.current).toEqual(blank);
    rerender(tx);
    expect(result.current.forward).toBe('≈46 mW');
    rerender(null);
    expect(result.current).toEqual(blank);
  });

  it.each([{ tx: false }, { tx_valid: false }, { fwd_valid: false }, { fresh: false },
    { age_ms: null }, { age_ms: 300 }, { age_ms: -1 }, { fwd_w: null }])(
    'rejects invalid polls even with cached top-level watts %j', patch => {
      const { result } = renderHook(() => useTxReadings({ ...tx, fwd_w: 6, tx_meter: { ...poll, ...patch } }));
      expect(result.current).toEqual(blank);
    },
  );

  it('uses ordinary watts on hamlib, old stations and without a usable estimate', () => {
    const { result, rerender } = renderHook(useTxReadings, { initialProps: tx });
    rerender({ ...tx, backend: 'hamlib' });
    expect(result.current.forward).toBe('0.0 W');
    rerender({ ...tx, tx_meter: { ...poll, bridge: { ...poll.bridge!, compensation: 0, fwd_mw: null } } });
    expect(result.current.forward).toBe('0.0 W');
    rerender({ ...tx, tx_meter: undefined, fwd_w: 3.2, ref_w: 0, swr: 1 });
    expect(result.current).toEqual({ forward: '3.2 W', reflected: '0.0 W', swr: '1.0' });
    rerender({ ...tx, tx: false });
    expect(result.current).toEqual(blank);
  });
});
