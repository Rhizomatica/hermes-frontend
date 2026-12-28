/**
 * `@hermes/ale` — the shared ALE (Automatic Link Establishment) module.
 *
 * Client entry point: the `AleProvider`/`useAle` state-and-commands surface,
 * plus a re-export of the canonical ALE types, constants and AMD helpers from
 * `@hermes/api`.
 *
 * The shared Next.js proxy route handler lives in `@hermes/ale/server`.
 */
export { AleProvider, useAle } from './AleProvider';
export type { AleContextValue } from './AleProvider';
export { AleCommandError } from './commands';
export type { AleCommands, AleSend } from './commands';
export { aleReducer, initialAleStore, ALE_EVENT_RING_MAX } from './aleReducer';
export type { AleStore, AleAction } from './aleReducer';

export {
  ALE_STATES_2G,
  ALE_STATES_4G,
  ALE_STATES,
  ALE_EVENT_KINDS,
  ALE_ADDRESS_RE,
  ALE_ADDRESS_MAX,
  ALE_AMD_MAX,
  ALE_LOST_CHAR,
  normalizeAmd,
  renderAmd,
} from '@hermes/api/ale';
export type {
  AleGeneration,
  AleWaveform,
  AleMode,
  AleStateValue,
  AleEventKind,
  AleState,
  AleEvent,
  AleStartArgs,
  AleCallArgs,
  AleSoundArgs,
  AleEventsQuery,
} from '@hermes/api';
export type { NormalizeAmdResult } from '@hermes/api/ale';
