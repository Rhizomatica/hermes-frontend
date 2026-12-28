import { describe, expect, it } from 'vitest';
import type { RadioState } from '@hermes/api';
import type { WsTopicEvent } from '@hermes/shared-auth';
import { initialRadioStore, radioReducer, type RadioStore } from './radioReducer';

const baseState: RadioState = {
  active_profile: 0,
  tx: false,
  frequency_hz: 7_100_000,
  mode: 'USB',
  backend: 'sbitx',
  s_meter_db: -73,
};

function event(data: unknown, seq = 1, snapshot = false): WsTopicEvent {
  return { topic: 'radio.state', seq, ts: '2026-01-01T00:00:00Z', snapshot, data };
}

function withState(overrides: Partial<RadioStore> = {}): RadioStore {
  return { ...initialRadioStore, state: baseState, seq: 5, ...overrides };
}

describe('radioReducer', () => {
  it('replaces the state on a snapshot', () => {
    const snapshot: RadioState = { ...baseState, tx: true, frequency_hz: 14_074_000, mode: 'CW' };

    const next = radioReducer(initialRadioStore, { type: 'state', event: event(snapshot, 1, true) });

    expect(next.state).toEqual(snapshot);
    expect(next.seq).toBe(1);
  });

  it('merges only the fields present in a partial event', () => {
    const next = radioReducer(withState(), { type: 'state', event: event({ tx: true }, 6) });

    expect(next.state).toMatchObject({
      active_profile: 0,
      frequency_hz: 7_100_000,
      mode: 'USB',
      s_meter_db: -73,
      tx: true,
    });
    expect(next.seq).toBe(6);
  });

  it('forgets dial and drive until a new snapshot on reconnect', () => {
    const next = radioReducer(withState(), { type: 'disconnect' });
    expect(next.state).toBeNull();
    expect(next.seq).toBeNull();
  });

  it('ignores malformed payloads', () => {
    const store = withState();
    for (const data of [null, undefined, 'nope', 42, [1, 2, 3]]) {
      expect(radioReducer(store, { type: 'state', event: event(data, 6) })).toBe(store);
    }
  });

  it('replaces the state and asks for a resync on a sequence gap', () => {
    const next = radioReducer(withState(), {
      type: 'state',
      event: event({ ...baseState, tx: true }, 9),
    });

    expect(next.state?.tx).toBe(true);
    expect(next.seq).toBe(9);
    expect(next.resyncToken).toBe(1);
  });

  it('does not treat a snapshot after a gap as a gap', () => {
    const next = radioReducer(withState(), {
      type: 'state',
      event: event({ ...baseState, tx: true }, 20, true),
    });

    expect(next.resyncToken).toBe(0);
  });

  it('stores profiles and settings', () => {
    const profiles = [{ profile: 0, frequency_hz: 7_100_000, mode: 'USB' as const }];
    const settings = {
      default_profile: 0,
      default_profile_fallback_s: null,
      step_hz: 1_000,
      swr_limit: 2.5,
      bfo_hz: null,
    };

    const withProfiles = radioReducer(initialRadioStore, { type: 'profiles', profiles });
    const next = radioReducer(withProfiles, { type: 'settings', settings });

    expect(next.profiles).toEqual(profiles);
    expect(next.settings).toEqual(settings);
  });

  it('bumps the resync token through the resync action', () => {
    expect(radioReducer(initialRadioStore, { type: 'resync' }).resyncToken).toBe(1);
  });
});
