import { describe, it, expect } from 'vitest';
import type { AleEvent, AleState } from '@hermes/api';
import type { WsTopicEvent } from '@hermes/shared-auth';
import { aleReducer, initialAleStore, ALE_EVENT_RING_MAX, type AleAction } from './aleReducer';

function stateEvent(overrides: Partial<WsTopicEvent>): WsTopicEvent {
  return {
    topic: 'ale.state',
    seq: 0,
    ts: '2026-12-21T00:00:00Z',
    snapshot: false,
    data: {},
    ...overrides,
  };
}

function eventEvent(data: unknown, overrides: Partial<WsTopicEvent> = {}): WsTopicEvent {
  return {
    topic: 'ale.events',
    seq: 0,
    ts: '2026-12-21T00:00:00Z',
    snapshot: false,
    data,
    ...overrides,
  };
}

const baseState = (): AleState => ({
  running: true,
  mode: 'listen',
  state: 'IDLE',
});

describe('aleReducer — state', () => {
  it('replaces state on a snapshot', () => {
    const store = aleReducer(initialAleStore, {
      type: 'state',
      event: stateEvent({ snapshot: true, seq: 1, data: baseState() }),
    });
    expect(store.state).toEqual(baseState());
    expect(store.stateSeq).toBe(1);
  });

  it('replaces state when there is none yet', () => {
    const store = aleReducer(initialAleStore, {
      type: 'state',
      event: stateEvent({ seq: 3, data: baseState() }),
    });
    expect(store.state).toEqual(baseState());
    expect(store.stateSeq).toBe(3);
  });

  it('merges a partial event into the current state', () => {
    const seeded = aleReducer(initialAleStore, {
      type: 'state',
      event: stateEvent({ snapshot: true, seq: 1, data: baseState() }),
    });
    const merged = aleReducer(seeded, {
      type: 'state',
      event: stateEvent({ seq: 2, data: { state: 'LINKED', peer: 'PU2UIT3' } }),
    });
    expect(merged.state).toEqual({ ...baseState(), state: 'LINKED', peer: 'PU2UIT3' });
    expect(merged.stateSeq).toBe(2);
  });

  it('detects a sequence gap and bumps resyncToken', () => {
    const seeded = aleReducer(initialAleStore, {
      type: 'state',
      event: stateEvent({ snapshot: true, seq: 5, data: baseState() }),
    });
    const gapped = aleReducer(seeded, {
      type: 'state',
      event: stateEvent({ seq: 9, data: { state: 'CALLING' } }),
    });
    expect(gapped.state).toEqual({ ...baseState(), state: 'CALLING' });
    expect(gapped.resyncToken).toBe(1);
  });

  it('merges the changed field on a gap rather than dropping the others', () => {
    const seeded = aleReducer(initialAleStore, {
      type: 'state',
      event: stateEvent({ snapshot: true, seq: 1, data: baseState() }),
    });
    const gapped = aleReducer(seeded, {
      type: 'state',
      event: stateEvent({ seq: 4, data: { votes: 12 } }),
    });
    expect(gapped.state).toEqual({ ...baseState(), votes: 12 });
    expect(gapped.resyncToken).toBe(1);
  });

  it('ignores non-record data', () => {
    const store = aleReducer(initialAleStore, {
      type: 'state',
      event: stateEvent({ data: 'not-an-object' }),
    });
    expect(store).toBe(initialAleStore);
  });

  it('bumps resyncToken on resync', () => {
    const store = aleReducer(initialAleStore, { type: 'resync' });
    expect(store.resyncToken).toBe(1);
  });

  it('returns the store unchanged for an unknown action', () => {
    const store = aleReducer(initialAleStore, { type: 'unexpected' } as unknown as AleAction);
    expect(store).toBe(initialAleStore);
  });
});

describe('aleReducer — events', () => {
  const makeEvent = (id: number): AleEvent => ({
    id,
    at: '2026-12-21T00:00:00Z',
    kind: 'call',
    peer: 'PU2UIT3',
  });

  it('appends an event to the ring', () => {
    const store = aleReducer(initialAleStore, {
      type: 'event',
      event: eventEvent(makeEvent(1)),
    });
    expect(store.events).toEqual([makeEvent(1)]);
  });

  it('keeps the ring oldest-first', () => {
    let store = initialAleStore;
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(1)) });
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(2)) });
    expect(store.events.map((e) => e.id)).toEqual([1, 2]);
  });

  it('deduplicates by id', () => {
    let store = initialAleStore;
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(1)) });
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(1)) });
    expect(store.events).toHaveLength(1);
  });

  it('bounds the ring to ALE_EVENT_RING_MAX', () => {
    let store = initialAleStore;
    for (let id = 1; id <= ALE_EVENT_RING_MAX + 5; id += 1) {
      store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(id)) });
    }
    expect(store.events).toHaveLength(ALE_EVENT_RING_MAX);
    expect(store.events[0]?.id).toBe(6);
    expect(store.events[ALE_EVENT_RING_MAX - 1]?.id).toBe(ALE_EVENT_RING_MAX + 5);
  });

  it('clears the ring on a snapshot (ids restart after a daemon restart)', () => {
    let store = initialAleStore;
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(1)) });
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(2)) });

    // radiod restarts and replays its history starting at id 1 again.
    store = aleReducer(store, {
      type: 'event',
      event: eventEvent(makeEvent(1), { snapshot: true }),
    });
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(2)) });

    expect(store.events.map((e) => e.id)).toEqual([1, 2]);
  });

  it('clears the ring on disconnect', () => {
    let store = initialAleStore;
    store = aleReducer(store, { type: 'event', event: eventEvent(makeEvent(1)) });
    store = aleReducer(store, { type: 'disconnect' });
    expect(store.events).toEqual([]);
  });

  it('ignores an event without a numeric id', () => {
    const store = aleReducer(initialAleStore, {
      type: 'event',
      event: eventEvent({ kind: 'call', peer: 'X' }),
    });
    expect(store.events).toEqual([]);
  });

  it('ignores non-record data', () => {
    const store = aleReducer(initialAleStore, {
      type: 'event',
      event: eventEvent(null),
    });
    expect(store.events).toEqual([]);
  });
});
