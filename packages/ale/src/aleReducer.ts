import type { AleEvent, AleState } from '@hermes/api';
import type { WsTopicEvent } from '@hermes/shared-auth';

/**
 * The bound on the in-memory event ring, matching the daemon's own buffer
 * (its "last 256").
 */
export const ALE_EVENT_RING_MAX = 256;

/**
 * App-local store for the ALE module, kept close to the daemon's shapes:
 * `state` is the last `ale.state` value and `events` the `ale.events` ring,
 * never derived mirrors.
 */
export interface AleStore {
  state: AleState | null;
  /** Sequence of the last `ale.state` event, for gap detection. */
  stateSeq: number | null;
  /** The event ring, oldest first. */
  events: AleEvent[];
  /** Bumped when a sequence gap requires a fresh subscription/snapshot. */
  resyncToken: number;
}

export const initialAleStore: AleStore = {
  state: null,
  stateSeq: null,
  events: [],
  resyncToken: 0,
};

export type AleAction =
  | { type: 'state'; event: WsTopicEvent }
  | { type: 'event'; event: WsTopicEvent }
  | { type: 'resync' };

export function aleReducer(store: AleStore, action: AleAction): AleStore {
  switch (action.type) {
    case 'state':
      return applyState(store, action.event);
    case 'event':
      return applyEvent(store, action.event);
    case 'resync':
      return { ...store, resyncToken: store.resyncToken + 1 };
    default:
      return store;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Apply an `ale.state` event. Snapshots replace the state; partial events
 * merge only the keys present. A sequence gap replaces the state and bumps
 * `resyncToken` so the provider subscribes again for a fresh snapshot.
 */
function applyState(store: AleStore, event: WsTopicEvent): AleStore {
  if (!isRecord(event.data)) return store;

  const patch = event.data as Partial<AleState>;
  const gap = !event.snapshot && store.stateSeq !== null && event.seq !== store.stateSeq + 1;

  if (event.snapshot || store.state === null || gap) {
    return {
      ...store,
      state: patch as AleState,
      stateSeq: event.seq,
      resyncToken: gap ? store.resyncToken + 1 : store.resyncToken,
    };
  }

  return { ...store, state: { ...store.state, ...patch }, stateSeq: event.seq };
}

/**
 * Apply an `ale.events` event: append one event to the ring, deduplicated by
 * `id` and bounded to {@link ALE_EVENT_RING_MAX} (oldest first). The snapshot
 * replay on (re)subscribe re-seeds the ring; dedup keeps it free of overlap.
 */
function applyEvent(store: AleStore, event: WsTopicEvent): AleStore {
  if (!isRecord(event.data)) return store;
  const aleEvent = event.data as AleEvent;
  if (typeof aleEvent.id !== 'number') return store;

  if (store.events.some((existing) => existing.id === aleEvent.id)) {
    return store;
  }

  const events = [...store.events, aleEvent];
  const trimmed = events.length > ALE_EVENT_RING_MAX
    ? events.slice(events.length - ALE_EVENT_RING_MAX)
    : events;
  return { ...store, events: trimmed };
}
