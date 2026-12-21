/**
 * `@hermes/ale` — the shared ALE (Automatic Link Establishment) module.
 *
 * Client entry point. Today it re-exports the canonical ALE types, constants
 * and AMD helpers from `@hermes/api` so every app imports ALE from one place.
 * The client provider/hook (`AleProvider`, `useAle`) land here in a later
 * phase (see docs/architecture/ale-module.md §9).
 *
 * The shared Next.js proxy route handler lives in `@hermes/ale/server`.
 */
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
} from '@hermes/api';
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
  NormalizeAmdResult,
} from '@hermes/api';
