# ALE Module — Design & Plan (shared across all apps)

**Status**: In progress (Phases 1–3 implemented — `@hermes/api` types/helpers, the shared `@hermes/ale` module and its client)
**Date**: 2026-12-18
**Author**: Frontend
**Scope**: `packages/api` (types + REST helpers), new `packages/ale` (`@hermes/ale`) client module, and the per-app proxy routes / consumers.

---

## 1. Context

`hermes-radio-daemon` now implements ALE (Automatic Link Establishment), both

- **2G** — PC-ALE, MIL-STD-188-141B Appendix A, and
- **4G** — WALE, MIL-STD-188-141D Appendix G.

The daemon exposes it through the **same REST + WebSocket surface for both
generations** (per Rafael's notes and the generated `docs/API-REFERENCE.md`,
tag `ale`, 9/9 operations implemented):

| Operation | Method / path | Role |
| --- | --- | --- |
| `getAleState` | `GET /ale` | readonly |
| `getAleEvents` | `GET /ale/events` | readonly |
| `startAle` | `POST /ale/start` | operator |
| `stopAle` | `POST /ale/stop` | operator |
| `callAle` | `POST /ale/call` | operator |
| `acceptAle` | `POST /ale/accept` | operator |
| `rejectAle` | `POST /ale/reject` | operator |
| `terminateAle` | `POST /ale/terminate` | operator |
| `soundAle` | `POST /ale/sound` | operator |

Real-time: **`ale.state`** and **`ale.events`** WebSocket topics.

The frontend has **no ALE code today**. This document defines a shared ALE
module so the capability is available to **every** app (shell, chat, gps,
radio) from one source of truth, rather than being siloed in `hermes-radio`.

## 2. Goals / Non-goals

### Goals
- One shared, typed ALE module consumed by all apps.
- Support **both 2G and 4G**; `generation` and `waveform` are first-class.
- Reuse the existing infrastructure: `packages/api` (daemon types + REST
  client), `packages/shared-auth` `useWebSocket` (topic subscription), and the
  ADR-006 state pattern (React Context + hooks, no external store).
- Handle the **RINGING** accept/reject window as a first-class, cross-app UX
  concern (not an afterthought).

### Non-goals (this phase)
- Per-app ALE *UI screens* (call log table, address book, etc.) — these are
  consumers of the module and come later.
- Editing ALE config (`core.ini [ale]`) — the REST API does **not** expose it
  (see §6).
- ALE voice/data transport itself; the daemon owns the radio and the link.

## 3. The daemon contract (authoritative summary)

Full text lives in `hermes-radio-daemon` `api/spec/api-rest.yaml` and
`docs/API-REFERENCE.md`. The shapes below are transcribed from the generated
reference (commit `main 186f772` era).

### 3.1 `AleState` (GET /ale, `ale.state` topic)

| Field | Type | Notes |
| --- | --- | --- |
| `running` | boolean | ALE built in and `ale:enable_ale` on |
| `mode` | `monitor` \| `listen` \| `scan` | |
| `state` | see §3.4 | link-layer state; "off" in monitor mode |
| `call_waiting` | boolean? | true while an incoming call waits for `accept`/`reject` (2G and 4G; the 4G-only `RINGING` state never appears in 2G) |
| `self` | string? | ≤15 chars |
| `peer` | string \| null | called / calling / linked |
| `frequency_hz` | int? | |
| `sideband` | `USB` \| `LSB`? | |
| `transmitting` | boolean? | |
| `link_seconds` | int? | |
| `votes` | int? | 0–48 |
| `channels` | int? | in the channel list |
| `owner` | `none` \| `ale` \| `ale_channel`? | who may tune/key |
| `handoff` | `none` \| `voice` \| `data`? | what the link was handed to |
| `auto_respond` | boolean? | |
| `channel_heard_at` | timestamp \| null? | |
| `samples_dropped` | int? | |
| `generation` | `2g` \| `4g`? | whose state this is (4g while a 4G call/link/sounding holds the channel) |
| `calls_generation` | `2g` \| `4g`? | `ale:generation` — the station's default for calls/soundings |

### 3.2 `AleEvent` (GET /ale/events, `ale.events` topic)

| Field | Type | Notes |
| --- | --- | --- |
| `id` | int | |
| `at` | timestamp | ISO 8601 UTC |
| `kind` | see §3.5 | |
| `peer` | string \| null | address / word; ≤15 chars |
| `text` | string \| null | AMD text, new state, link-end reason, or sounding TIS/TWAS; ≤90 chars; `~` = a char lost to a failed PDU |
| `frequency_hz` | int \| null | |
| `receiver` | `stock` \| `combining` \| null | |
| `combined` | int \| null | |
| `preamble` | `DATA` \| `THRU` \| `TO` \| `TWAS` \| `FROM` \| `TIS` \| `CMD` \| `REP` \| null | |
| `unanimous` | int \| null | 0–48 |
| `generation` | `2g` \| `4g`? | **every** event now carries it |

### 3.3 Request args

- **`AleStartArgs`**: `{ mode: 'listen' | 'scan' }`
- **`AleCallArgs`**:
  - `to` — string, required, `^[A-Z0-9@?]+$`, ≤15
  - `amd` — string?, expanded set `0x20–0x5F` (uppercase, ≤90; a space is a valid character and is kept); `^…` tokens are HERMES handoff tokens (`^D` = data link)
  - `handoff` — `data` | `voice`?
  - `voice_mode` — `ssb` | `rade`? (with `handoff: voice`)
  - `generation` — `2g` | `4g`?
  - `waveform` — `deep` | `fast`? (4G only; **422 on 2G**)
- **`AleSoundArgs`**: `{ twas?: boolean; generation?: '2g'|'4g'; waveform?: 'deep'|'fast' }`
  (`waveform` 4G only)

### 3.4 `AleState.state` enum (2G + 4G)

2G set: `IDLE`, `SCANNING`, `CALLING`, `HANDSHAKE`, `LINKED`, `SOUNDING`,
`ERROR` (plus an "off"/`False` value in monitor mode).

4G set (WALE): `CAPTURED`, `LBT`, `WAITING`, `RINGING`, `CONFIRMING`,
`ANSWERING`, `TERMINATING` (plus `IDLE`, `CALLING`, `LINKED`, `SOUNDING`
shared with 2G).

> ✅ **Verified** — the spec's `AleState.state` enum is
> `[OFF, IDLE, SCANNING, CALLING, HANDSHAKE, LINKED, SOUNDING, ERROR, …]` and
> `state` is a required field; `OFF` denotes "no link-layer state" in monitor
> mode. The TS type is therefore a non-nullable `AleStateValue` (no `null` /
> `false` / absent on the wire).

### 3.5 `AleEvent.kind` enum

`word`, `state`, `call`, `linked`, `terminated`, `amd`, `channel`, `sounding`,
`wale_pdu`.

- `amd` — an AMD/text message (2G and 4G), delivered to the station **called**.
- `wale_pdu` — any 4G PDU overheard: `peer` = sender, `text` = what it says
  (for a station that only listens).
- `sounding` — another station's TIS/TWAS sounding.

### 3.6 Key behaviours to encode in the UI

- **Incoming-call window** — a call for this station waits for `accept`/`reject`
  only while the caller waits for the confirm: **≈2.5 s** (Deep WALE) /
  **≈3.7 s** (Fast), or `ale:accept_timeout_s` if sooner. A 2G caller that has
  several channels moves on to the next one after **≈2.4 s**, so the accept must
  go out immediately too. The UI must put an accept/reject control in front of
  the user at once, or rely on `ale:auto_respond` / `ale:answer` allowlisting.
  Detect a waiting call with `AleState.call_waiting` (true for both generations)
  rather than the 4G-only `state: RINGING`.
- **`reject`** sends a TWAS (2G) or an LSU_Term with reason REFUSED (4G); the
  caller stops and does not retry.
- **AMD charset** — send: uppercase only, within `0x20–0x5F` (a space is a valid
  character), ≤90. Render: `~` marks a lost character. Untrusted input; render
  as plain text.
- **Role** — all mutating ALE operations require `operator`; reads are
  `readonly`.

## 4. Proposed architecture

```
packages/api          (types + server-side REST client)   [extend]
  src/types.ts        AleState, AleEvent, AleGeneration, AleWaveform, args…
  src/ale.ts          ALE constants, enums, AMD validation/helpers
  src/index.ts        re-exports + ale*() REST helpers

packages/ale          (NEW — shared client + server module @hermes/ale)
  src/index.ts        AleProvider, useAle, types re-export (client)
  src/AleProvider.tsx React Context + reducer (ADR-006), subscribes ale.state/ale.events
  src/aleReducer.ts   state + event-ring reducer
  src/commands.ts     start/stop/call/accept/reject/terminate/sound → REST proxy
  src/amd.ts          client AMD validation + rendering ("~" → lost-char)
  src/server.ts       ONE shared Next.js route handler for /api/ale/[...slug] (server)

apps/*/src/app/api/ale/[...slug]/route.ts   (thin re-export, per app that needs ALE)
```

### Decision: types + REST helpers in `@hermes/api`, client module in `@hermes/ale`

- **Types stay in `@hermes/api`** — every daemon schema (`RadioState`,
  `RadioProfile`, …) already lives there, and client code already imports those
  types from `@hermes/api`. Adding ALE types there keeps one canonical source.
- **REST helpers stay in `@hermes/api`** — alongside `getRadioState`,
  `listProfiles`, etc.; used only server-side by Next proxy routes.
- **A new `@hermes/ale` package** — this is the cross-app "module" the request
  calls for. It holds both sides of the feature: the client provider/hook and
  command/AMD logic (peer-depending on `@hermes/shared-auth` for `useWebSocket`
  and `@hermes/api` for types), **and** a single shared server route handler
  (`./server` export). A dedicated package is preferred over extending
  `@hermes/shared-auth`, which is infrastructure (auth/ws/locale), not a radio
  feature.

### Decision: commands over WebSocket (primary), REST proxy as fallback

The daemon contract gives REST for commands and WS topics for state/events,
*and* exposes all seven ALE commands over the WS `hermes.v1` command channel
(`hello.commands`: `ale.start`, `ale.stop`, `ale.call`, `ale.accept`,
`ale.reject`, `ale.terminate`, `ale.sound` — `accept`/`reject`/`stop`/
`terminate` take no args). Follow it exactly:

- **Reads + live feed** → `useWebSocket().subscribe('ale.state'|'ale.events')`.
- **Commands** → `sendCommand('ale.*', …)` over the WS (lowest latency, and a
  typed `HermesCommandError` carrying `code`), falling back to the same-origin
  `/api/ale/…` Next proxy when the socket is not connected.

The `@hermes/ale` command helpers take an optional base path (default
`/api/ale`) so any app that mounts the shared route can issue commands even
with no live socket.

### Decision: one shared route handler, mounted per app (common code)

The ALE REST proxy is written **once**, as a single Next.js route handler in
`@hermes/ale` (`./server` export) that dispatches by method + slug. Each app
that needs ALE mounts a one-line catch-all route:

```ts
// apps/*/src/app/api/ale/[...slug]/route.ts
export { GET, POST } from '@hermes/ale/server';
```

This keeps the proxy **common** across apps (no per-app endpoint duplication)
while respecting that Next.js route handlers must be declared inside each app's
`app/api/` tree. Apps that only *read* ALE over WebSocket need no route at all.

> ✅ **Verified** — the daemon exposes all seven ALE *commands* over the WS
> `hermes.v1` channel (`hello.commands`). `sendCommand('ale.accept', …)` is
> therefore the low-latency path for the RINGING window; the REST proxy is the
> fallback (see the decision above).

## 5. Detailed design

### 5.1 Types (`packages/api/src/types.ts`)

```ts
export type AleGeneration = '2g' | '4g';
export type AleWaveform = 'deep' | 'fast';
export type AleMode = 'monitor' | 'listen' | 'scan';
export type AleStateValue =
  | 'IDLE' | 'SCANNING' | 'CALLING' | 'HANDSHAKE' | 'LINKED'
  | 'SOUNDING' | 'ERROR'
  | 'CAPTURED' | 'LBT' | 'WAITING' | 'RINGING'
  | 'CONFIRMING' | 'ANSWERING' | 'TERMINATING';
export type AleEventKind =
  | 'word' | 'state' | 'call' | 'linked' | 'terminated'
  | 'amd' | 'channel' | 'sounding' | 'wale_pdu';

export interface AleState {
  running: boolean;
  mode: AleMode;
  state: AleStateValue;             // 'OFF' in monitor mode (not null/false)
  call_waiting?: boolean;           // true while a call waits for accept/reject (2G and 4G)
  self?: string;
  peer?: string | null;
  frequency_hz?: number;
  sideband?: 'USB' | 'LSB';
  transmitting?: boolean;
  link_seconds?: number;
  votes?: number;
  channels?: number;
  owner?: 'none' | 'ale' | 'ale_channel';
  handoff?: 'none' | 'voice' | 'data';
  auto_respond?: boolean;
  channel_heard_at?: string | null;
  samples_dropped?: number;
  generation?: AleGeneration;
  calls_generation?: AleGeneration;
}

export interface AleEvent {
  id: number;
  at: string;
  kind: AleEventKind;
  peer?: string | null;
  text?: string | null;
  frequency_hz?: number | null;
  receiver?: 'stock' | 'combining' | null;
  combined?: number | null;
  preamble?: 'DATA' | 'THRU' | 'TO' | 'TWAS' | 'FROM' | 'TIS' | 'CMD' | 'REP' | null;
  unanimous?: number | null;
  generation?: AleGeneration;
}

export interface AleStartArgs { mode: 'listen' | 'scan'; }
export interface AleCallArgs {
  to: string;
  amd?: string;
  handoff?: 'data' | 'voice';
  voice_mode?: 'ssb' | 'rade';
  generation?: AleGeneration;
  waveform?: AleWaveform;
}
export interface AleSoundArgs {
  twas?: boolean;
  generation?: AleGeneration;
  waveform?: AleWaveform;
}
```

### 5.2 Constants + helpers (`packages/api/src/ale.ts`)

- `ALE_STATES_2G`, `ALE_STATES_4G`, `ALE_STATES` (union) — for labels/badges.
- `ALE_EVENT_KINDS` — for the event log.
- `ALE_ADDRESS_RE = /^[A-Z0-9@?]+$/`, `ALE_AMD_MAX = 90`.
- `normalizeAmd(text)` — uppercase, reject chars outside `0x20–0x5F` (a space
  is valid and kept), enforce ≤90. Returns `{ ok, value?, error? }`.
- `renderAmd(text)` — escape for plain-text render; `~` → a visible "lost char"
  glyph (e.g. `·`/`�`) in UI only, never on the wire.

### 5.3 REST helpers (`packages/api/src/index.ts`)

Mirror the existing radio helpers; all return `{ data, status }`:

```ts
getAleState(cookie?, authorization?)
getAleEvents(query?, cookie?, authorization?)   // { limit?, cursor? }
startAle(body: AleStartArgs, …)
stopAle()
callAle(body: AleCallArgs, …)
acceptAle()
rejectAle()
terminateAle()
soundAle(body: AleSoundArgs, …)
```

### 5.4 Client module (`packages/ale`)

**`AleProvider`** (React Context + `useReducer`, ADR-006):

- Subscribes to `ale.state` → `dispatch({ type:'state', event })`.
- Subscribes to `ale.events` → appends to a bounded ring (e.g. last 256),
  keys on `event.id`.
- On `connected`, seeds the ring from `GET /ale/events` (snapshot) so the log
  is correct across reconnects; exposes a `refresh()` (resync token, same
  pattern as `RadioProvider`).
- Exposes `state`, `events`, `connectionState`, `role` (from `hello`), and
  command actions.

**`useAle()`** returns:

```ts
{
  connectionState, role,
  state: AleState | null,
  events: AleEvent[],              // oldest-first ring
  refresh(),
  start(mode), stop(),
  call(args), accept(), reject(), terminate(), sound(args),
  // each command resolves the new AleState, rejects with a typed error
}
```

Command actions run over the WebSocket (`sendCommand('ale.*', …)`), falling
back to `fetch('/api/ale/*')` (base configurable) when the socket is not
connected. Each returns the `AleState` the daemon sends back and normalises the
WS `HermesCommandError` or the REST RFC 9457 `Problem` into a single typed
`AleCommandError` carrying `code` (and `status` for REST).

**Shared UI primitives** (optional, phase 2): a `useRinging()` selector that is
true while `state.call_waiting` (the cross-generation "a call is waiting"
signal — `state.state === 'RINGING'` is 4G-only and misses every 2G call), a
presentational `<AleCallPrompt>` (peer, AMD text, generation/waveform,
Accept/Reject) for the shell's global notifier, and an `<AleStatusBadge>`. The
shell owns the single ringing prompt; the radio app carries the live-call
controls instead. i18n strings follow the existing `messages/*.json` pattern
(en/pt/es).

### 5.5 The RINGING window — cross-app UX

The window (≈2.5 s Deep / 3.7 s Fast) is shorter than a human can reliably
react on a 7-inch touchscreen. Design guidance, encoded in the module:

1. **Near-zero-latency path** — accept/reject must not wait on a round-trip
   through a slow proxy; prefer the WS command path if it exists (§4 verify
   item). Pre-focus the accept button; large touch targets.
2. **One global notifier, owned by the shell** — the shell (the always-present
   launcher) is the single place that renders the ringing prompt, so the user
   sees it no matter which app is on screen. Other apps do not render their own
   prompt. The caller will not wait, so the prompt must appear immediately —
   and auto-dismiss when `call_waiting` returns to false (the caller timed out
   and moved on), so a stale prompt never sticks.
3. **Accept → hand off to the radio app** — when the user accepts, the shell
   sends `accept` over the WebSocket *first* (within the window), then redirects
   the browser to the radio app (`appUrl('radio')` from `@hermes/shared-auth`),
   where the now-live link's controls are. The landing view follows
   `AleState.handoff`: `voice` → the voice/PTT controls, `data` → the AMD/message
   view, `none` → the ALE status. Fire the command before navigating — never let
   the redirect delay the accept.
4. **Auto-respond / allowlist is the fallback** — for unattended operation,
   surface `auto_respond` from `AleState` and recommend `ale:auto_respond` or
   `ale:answer` allowlisting in core.ini. The frontend must not assume a human
   is watching.
5. **Reject = final** — the UI copy should make clear that reject sends a
   REFUSED and the caller will not retry.

## 6. Configuration is read-only from the frontend

`generation`, `wale_waveform`, and `wale_address_file` live in `core.ini
[ale]` and are **not** exposed by any of the 9 REST operations. The frontend
can only:

- **read** the effective defaults via `AleState.generation` / `calls_generation`,
- **override** per-call via `generation` / `waveform` on `POST /ale/call` and
  `POST /ale/sound`.

So the module does **not** include an ALE settings editor. If one is wanted,
that is a separate daemon feature (a `PATCH /ale/settings` or similar does not
exist yet) — flag to Rafael rather than assuming.

## 7. Cross-app consumption (consumers of the module)

The module is built once; each app opts in to the slice it needs.

| App | Consumes | Notes |
| --- | --- | --- |
| **hermes-radio** | full — control, call, sound, event log, live call (voice/data) | operator role; mounts the shared `/api/ale/[...slug]` route; where the user lands after accepting |
| **hermes-shell** | station status (mode/state/generation) + the one global ringing prompt | readonly + `accept`/`reject` only; owns the prompt and redirects to the radio app on accept |
| **hermes-chat** | `amd` / `wale_pdu` text as a read-only feed | future; WebSocket only, no route needed |
| **hermes-gps** | none initially | |

### Proxy routes are shared, not owned

The route handler lives once in `@hermes/ale` (see §4); each app that needs to
issue commands mounts the same one-line catch-all route. No app "owns" ALE —
the handler and the `@hermes/api` helpers it calls are common code. Apps that
only read over WebSocket (chat) mount nothing.

## 8. Testing

- **Unit** (`vitest`): `normalizeAmd` / `renderAmd` (charset, length, `~`),
  `aleReducer` (state merge, event ring dedup/ordering), command error
  normalisation.
- **E2E** (`hermes-radio` Playwright + `fake-station.ts`): extend the fake
  station to emit `ale.state` (incl. a `RINGING` snapshot) and `ale.events`;
  assert the ringing prompt appears and accept/reject issues the right POST.

## 9. Implementation phases

1. ✅ **Types + constants + AMD helpers** in `@hermes/api` (pure, unit-tested).
2. ✅ **REST helpers** in `@hermes/api` + the shared route handler in
   `@hermes/ale` (`./server`), mounted as `[[...slug]]` in `hermes-radio`.
3. ✅ **`@hermes/ale` client**: `AleProvider`/`useAle`, reducer, commands.
4. **hermes-radio** ALE control UI + event log (first consumer, validates the
   module end-to-end against a live station).
5. **hermes-shell** station ALE status + global ringing prompt, redirecting to
   the radio app on accept (proves the cross-app story and the RINGING UX).
6. **(future)** chat AMD/wale_pdu feed.

## 10. Open questions / verify against a live station

1. ✅ `AleState.state` in monitor mode is `"OFF"` (required, non-nullable) — see §3.4.
2. ✅ The daemon exposes all seven `ale.*` commands over the WS `hermes.v1`
   channel; `accept`/`reject` go over WS for the RINGING window (see §4).
3. ✅ The shared handler is mounted as `[[...slug]]` (optional catch-all) so
   `GET /api/ale` (state) also resolves; `./server` works under
   `moduleResolution: bundler` with no client/server boundary leak.
4. ✅ `GET /ale/events` returns `{ data, next_cursor }` like the other
   collections. The client seeds its ring from the WS `ale.events` snapshot
   replay (not REST), so `next_cursor` is only used by non-WS consumers.
5. ✅ `hello.topics`/`hello.commands` enumerate `ale.state`, `ale.events` and
   the `ale.*` commands — usable for feature-gating the UI (still to be wired
   into the consumers).
