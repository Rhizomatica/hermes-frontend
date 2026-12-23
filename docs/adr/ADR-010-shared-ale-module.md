# ADR-010: Shared ALE Module

**Status**: Accepted
**Date**: 2026-12-18
**Deciders**: Frontend

---

## Context

`hermes-radio-daemon` now implements ALE — 2G (PC-ALE, MIL-STD-188-141B
Appendix A) and 4G (WALE, MIL-STD-188-141D Appendix G) — behind one REST +
WebSocket surface (`GET /ale`, `GET /ale/events`, `POST /ale/{start,stop,call,
accept,reject,terminate,sound}`, and the `ale.state` / `ale.events` topics).
See the daemon's `docs/API-REFERENCE.md` (tag `ale`).

The frontend has no ALE code today. The request is to make ALE available to the
**entire application** — shell, chat, gps and radio — not just `hermes-radio`.
In particular, a 4G incoming call only waits for `accept`/`reject` for ≈2.5 s
(Deep WALE) / 3.7 s (Fast), which is shorter than a human can react on the
7-inch touchscreen. This makes ALE state a *station-wide* concern: the ringing
prompt must be renderable from whichever app is active, not buried in the radio
app.

## Decision

**We will implement ALE as a shared `@hermes/ale` module consumed by every app,
split across two existing-and-new packages:**

1. **`@hermes/api`** (extended) — the canonical daemon *types* (`AleState`,
   `AleEvent`, `AleGeneration`, `AleWaveform`, `AleStartArgs`, `AleCallArgs`,
   `AleSoundArgs`), the AMD charset/validation helpers, and the server-side REST
   helpers (`getAleState`, `startAle`, `callAle`, …). This keeps one source of
   truth for daemon schemas, alongside `RadioState` etc.
2. **`@hermes/ale`** (new) — the cross-app *module*: the client
   `AleProvider`/`useAle` (React Context + `useReducer`, per ADR-006) and a
   **single shared Next.js route handler** (a `./server` export) for
   `/api/ale/[...slug]`, mounted per app as a one-line catch-all route.

Support **both 2G and 4G**; `generation` and `waveform` are first-class fields
throughout, never hidden behind a 2G-only model.

### State/event flow

- **Live state and events** come over the existing shared WebSocket
  (`useWebSocket().subscribe('ale.state' | 'ale.events')`), so any app can
  subscribe without new plumbing.
- **Commands** go over the WebSocket command channel (`sendCommand('ale.*')`)
  as the primary path, falling back to the same-origin `/api/ale/*` REST proxy
  when the socket is not connected. All seven ALE operations (`ale.start`,
  `ale.stop`, `ale.call`, `ale.accept`, `ale.reject`, `ale.terminate`,
  `ale.sound`) are in the daemon's `hello.commands`, and `accept`/`reject`
  take no arguments — so the ≈2.5–3.7 s RINGING window is answered on the
  lowest-latency path. (Revised from the original "REST for commands" decision,
  which assumed WS ALE commands were unverified; they are now confirmed in
  `api-ws.yaml`.)

### Shared proxy routes (common code)

The ALE REST proxy is written once in `@hermes/ale` and mounted per app:

```ts
// apps/*/src/app/api/ale/[...slug]/route.ts
export { GET, POST } from '@hermes/ale/server';
```

No app "owns" ALE; the handler and the `@hermes/api` helpers it calls are common.

## Consequences

### Positive
- One typed ALE surface for all apps; no per-app duplication of types, REST
  calls, or proxy handlers.
- The RINGING prompt can be surfaced app-independently (the shell), matching the
  short accept/reject window.
- Follows existing architecture: `@hermes/api` types/helpers (ADR-001), shared
  WebSocket (ADR-002), React Context + hooks state (ADR-006).

### Negative
- A new package adds a workspace and peer-dependency boundary
  (`@hermes/ale` → `@hermes/shared-auth`, `@hermes/api`).
- A shared route handler imported from a package subpath is a slightly unusual
  Next.js pattern; the client/server split must be verified under
  `moduleResolution: bundler` (no `use client` leaking into the handler, no
  React import on the server path).
- The ≈2.5–3.7 s RINGING window is a hard UX constraint the frontend cannot
  change; unattended operation still depends on `ale:auto_respond` /
  `ale:answer` in core.ini.

### Mitigations
- `@hermes/ale` keeps the client (`./src/index.ts`) and server (`./src/server.ts`)
  entry points separate via the package `exports` map, mirroring
  `@hermes/shared-auth`'s `./testing` subpath.
- ALE config (`generation`, `wale_waveform`, `wale_address_file`) is **read-only**
  from the frontend (not exposed by the 9 REST operations); the module reads
  effective defaults from `AleState` and offers per-call overrides only.

## Alternatives Considered

| Alternative | Rejected Because |
| --- | --- |
| **ALE built only into `hermes-radio`** | Violates the "entire application" requirement; the cross-app RINGING prompt needs ALE state everywhere. |
| **Types + provider all in `@hermes/shared-auth`** | `shared-auth` is infrastructure (auth/ws/locale), not radio features; ALE would bloat it and couple it to the daemon's ALE schema. |
| **ALE commands over WebSocket only** | ~~The daemon's authoritative surface is REST for commands + WS topics for state/events; REST is the documented path (WS ALE commands unverified).~~ Verified: the daemon exposes all seven `ale.*` commands over `hermes.v1`, so WS is now the primary command path (REST proxy kept as fallback). |
| **One authoritative app owns the proxy routes** | Forces cross-origin calls between co-deployed apps; a single shared handler mounted per app is DRY without CORS concerns. |
| **Per-endpoint route files duplicated in each app** | Duplicates 9 handlers per app; a shared catch-all handler avoids it. |

## References

- Daemon ALE contract: `hermes-radio-daemon` `api/spec/api-rest.yaml` and
  `docs/API-REFERENCE.md` (tag `ale`).
- Design: `docs/architecture/ale-module.md`.
- ADR-001 (API client), ADR-002 (WebSocket client), ADR-006 (state management),
  ADR-007 (multi-app deployment).
