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
  | { type: 'resync' }
  | { type: 'disconnect' };

export function aleReducer(store: AleStore, action: AleAction): AleStore {
  switch (action.type) {
    case 'state':
      return applyState(store, action.event);
    case 'event':
      return applyEvent(store, action.event);
    case 'resync':
      return { ...store, resyncToken: store.resyncToken + 1 };
    case 'disconnect':
      // The socket dropped: the event ring is stale. radiod restarts its id
      // sequence at 1 on (re)start and, when its history is empty, sends no
      // snapshot event, so the ring must be cleared here rather than left to
      // the snapshot replay.
      return { ...store, state: null, stateSeq: null, events: [] };
    default:
      return store;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Apply an `ale.state` event. Snapshots (and the first state) replace the
 * state; partial events merge only the keys present. A sequence gap still
 * merges (partial events carry only the fields that changed, so replacing
 * would drop the rest until the next snapshot) but also bumps `resyncToken` so
 * the provider subscribes again for a fresh snapshot.
 */
function applyState(store: AleStore, event: WsTopicEvent): AleStore {
  if (!isRecord(event.data)) return store;

  const patch = event.data as Partial<AleState>;
  const gap = !event.snapshot && store.stateSeq !== null && event.seq !== store.stateSeq + 1;

  if (event.snapshot || store.state === null) {
    return { ...store, state: patch as AleState, stateSeq: event.seq };
  }

  return {
    ...store,
    state: { ...store.state, ...patch },
    stateSeq: event.seq,
    resyncToken: gap ? store.resyncToken + 1 : store.resyncToken,
  };
}

/**
 * Apply an `ale.events` event: append one event to the ring, deduplicated by
 * `id` and bounded to {@link ALE_EVENT_RING_MAX} (oldest first). A snapshot
 * begins the ring afresh — radiod restarts its id sequence at 1 on (re)start
 * and replays its whole history on each subscribe, so any prior ring is stale
 * and its ids would otherwise shadow the new events.
 */
function applyEvent(store: AleStore, event: WsTopicEvent): AleStore {
  if (event.snapshot) {
    return appendEvent({ ...store, events: [] }, event);
  }
  return appendEvent(store, event);
}

function appendEvent(store: AleStore, event: WsTopicEvent): AleStore {
  if (!isRecord(event.data)) return store;
  const data = event.data as Partial<AleEvent>;
  if (typeof data.id !== 'number' || typeof data.at !== 'string' || typeof data.kind !== 'string') {
    return store;
  }
  const aleEvent: AleEvent = { ...data, id: data.id, at: data.at, kind: data.kind };

  if (store.events.some((existing) => existing.id === aleEvent.id)) {
    return store;
  }

  const events = [...store.events, aleEvent];
  const trimmed = events.length > ALE_EVENT_RING_MAX
    ? events.slice(events.length - ALE_EVENT_RING_MAX)
    : events;
  return { ...store, events: trimmed };
}
