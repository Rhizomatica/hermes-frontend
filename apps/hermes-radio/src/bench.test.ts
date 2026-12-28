import { describe, expect, it } from 'vitest';
import type { RadioState } from '@hermes/api';
import { benchReady } from './bench';

describe('dummy-load panel', () => {
  const state: RadioState = {
    backend: 'sbitx', active_profile: 0, mode: 'LSB', frequency_hz: 6978000, power: 5, tx: false,
  };
  it('only arms on the low-drive bench preset', () => {
    expect(benchReady(state)).toBe(true);
    expect(benchReady(null)).toBe(false);
    for (const change of [{ active_profile: 1 }, { frequency_hz: 7050000 }, { power: 6 },
      { power: undefined }, { digital_voice: true }, { protection: true }]) {
      expect(benchReady({ ...state, ...change })).toBe(false);
    }
  });
  it('disarms on missing or excessive forward power or SWR in TX', () => {
    const tx = { ...state, tx: true, fwd_w: 0.6, swr: 1.1 };
    expect(benchReady(tx)).toBe(true);
    expect(benchReady({ ...tx, fwd_w: 10 })).toBe(false);
    expect(benchReady({ ...tx, swr: 2 })).toBe(false);
    expect(benchReady({ ...tx, fwd_w: null })).toBe(false);
    expect(benchReady({ ...tx, swr: null })).toBe(false);
  });
});
