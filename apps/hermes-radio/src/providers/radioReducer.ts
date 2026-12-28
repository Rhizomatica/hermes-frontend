import type { RadioProfile, RadioSettings, RadioState } from '@hermes/api';
import type { WsTopicEvent } from '@hermes/shared-auth';

/**
 * App-local store for the radio app. Kept deliberately close to the daemon's
 * shapes: `state` is the last `radio.state` value, never a derived mirror.
 */
export interface RadioStore {
  state: RadioState | null;
  seq: number | null;
  profiles: RadioProfile[];
  settings: RadioSettings | null;
  /** Bumped when a sequence gap requires a fresh subscription/snapshot. */
  resyncToken: number;
}

export const initialRadioStore: RadioStore = {
  state: null,
  seq: null,
  profiles: [],
  settings: null,
  resyncToken: 0,
};

export type RadioAction =
  | { type: 'state'; event: WsTopicEvent }
  | { type: 'profiles'; profiles: RadioProfile[] }
  | { type: 'settings'; settings: RadioSettings | null }
  | { type: 'disconnect' }
  | { type: 'resync' };

export function radioReducer(store: RadioStore, action: RadioAction): RadioStore {
  switch (action.type) {
    case 'state':
      return applyState(store, action.event);
    case 'profiles':
      return { ...store, profiles: action.profiles };
    case 'settings':
      return { ...store, settings: action.settings };
    case 'disconnect':
      return { ...store, state: null, seq: null };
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
 * Apply a `radio.state` event. Snapshots replace the state; partial events
 * merge only the keys present. A sequence gap replaces the state and bumps
 * `resyncToken` so the provider subscribes again for a fresh snapshot.
 */
function applyState(store: RadioStore, event: WsTopicEvent): RadioStore {
  if (!isRecord(event.data)) return store;

  const patch = event.data as Partial<RadioState>;
  const gap = !event.snapshot && store.seq !== null && event.seq !== store.seq + 1;

  if (event.snapshot || store.state === null || gap) {
    return {
      ...store,
      state: patch as RadioState,
      seq: event.seq,
      resyncToken: gap ? store.resyncToken + 1 : store.resyncToken,
    };
  }

  return { ...store, state: { ...store.state, ...patch }, seq: event.seq };
}
