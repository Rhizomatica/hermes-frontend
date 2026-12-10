# Phase 4 — Remote Radio App Task List

**Project**: hermes-fronted
**Phase Duration**: Weeks 10–14 (indicative)
**Prerequisites**: Phase 1 complete (`@hermes/shared-auth`, auth guard, shell), daemon D1 (`rig.controls`) and D2 (transmit timeout) from the contract plan
**Generated**: 2026-12-08

**Contract plan**: `hermes-radio-daemon/docs/REMOTE-UI-PLAN.md` is the
source of truth for the API surface, daemon gaps, safety rules and device
targets. Do not duplicate protocol decisions here; update that plan when the
contract changes.

## Phase Objectives

Deliver `apps/hermes-radio`, one responsive web app that operates a single
station over `hermes.v1` and WebRTC. It must work on the sBitx 800×480 kiosk,
a desktop browser and a phone/tablet PWA, including control-only operation
when the station uses its wired headset.

v1 is voice operation only: tune, mode, profiles, PTT, RX/TX audio, core rig
controls, meters and (as a follow-up) spectrum. Digital modes, ALE, Mercury,
broadcast and recordings are out of scope.

---

## Week 10: Contract Spike and Skeleton

### [ ] Task 4.1.1: Daemon contract spike on a real station

**Description**: Before scaffolding the app, exercise the exact commands and
media path from the contract plan on a test station with a dummy load. This
de-risks `rig.controls`, PTT ownership, WebRTC on the three browsers and
session expiry.

**Acceptance Criteria**:
- [ ] `rig.controls` returns the station's real capability list; `not_supported` when absent
- [ ] `radio.set` frequency/mode and `radio.select_profile` are reflected in `radio.state`
- [ ] `radio.ptt` from two connections: owner keys, second gets `no_ptt`/`busy`, closing the owner unkeys
- [ ] `rtc.offer` RX works in desktop Chrome, Android Chrome and iOS Safari
- [ ] `rtc.offer` TX works on desktop Chrome with the browser DSP disabled
- [ ] Spectrum binary frames arrive for at least 60 s without gaps or growth
- [ ] Session expiry closes the socket with 1008 and the reason is visible
- [ ] Findings and the daemon commit are appended to the contract plan or a linked note

**Files to Create/Edit**:
- `docs/notes/radio-v1-spike.md` — findings, browsers, daemon commit, blockers

**Doc Reference**: contract plan §7 Phase 0

---

### [x] Task 4.1.2: Scaffold `apps/hermes-radio`

**Description**: Create the app from the same pattern as `hermes-gps` /
`hermes-chat-final`: App Router, auth guard, theme, locale, PWA manifest,
`WebSocketProvider`, API proxy, port 4003, `NEXT_PUBLIC_BASE_PATH` support.

**Acceptance Criteria**:
- [x] Workspace entry in root `package.json`, `turbo.json` filters and lockfile
- [x] `npm run dev:radio` starts the app on port 4003
- [x] Login guard redirects unauthenticated users to the shell login and back
- [x] `WebSocketProvider` connects to `NEXT_PUBLIC_WS_URL` and ignores a missing socket gracefully
- [x] `next.config.ts` builds a CSP that allows the daemon WS origin
- [x] Dark/light theme and en/pt-BR locale providers match the other apps
- [x] App builds in CI and fits the ARM64 Docker target

**Files to Create/Edit**:
- `apps/hermes-radio/` — app scaffold
- `package.json` — script and workspace entry
- `apps/hermes-radio/next.config.ts` — CSP, transpiled packages, base path
- `apps/hermes-radio/src/app/layout.tsx` — providers
- `apps/hermes-radio/src/app/page.tsx` — placeholder operating page

**Doc Reference**: ADR-007, ADR-008, ADR-009, existing app scaffolds

---

### [x] Task 4.1.3: Shared WebSocket binary frames

**Description**: `WebSocketProvider` currently drops binary frames, so the
radio app cannot draw the spectrum. Extend the shared provider without
breaking existing subscribers.

**Acceptance Criteria**:
- [x] `ws.binaryType = 'arraybuffer'`
- [x] A binary handler API is exposed (by kind or a global frame callback)
- [x] Text frames, replies, events and reconnect behaviour are unchanged
- [x] Existing provider tests pass; new tests cover binary dispatch and unsubscribe
- [x] No binary work happens when no handler is registered
- [x] API documented in `useWebSocket.ts` JSDoc

**Files to Create/Edit**:
- `packages/shared-auth/src/WebSocketProvider.tsx`
- `packages/shared-auth/src/useWebSocket.ts`
- `packages/shared-auth/src/WebSocketProvider.test.tsx` (or existing test file)

**Doc Reference**: contract plan §6.5, daemon `docs/API-WS-REFERENCE.md` Binary frames

---

### [ ] Task 4.1.4: Preserve command error codes in `sendCommand`

**Description**: The provider rejects with a plain `Error`, losing the
daemon's `code` (`no_ptt`, `busy`, `rate_limited`, `tx_timeout`, ...). The
radio UI needs the code to show the right recovery.

**Acceptance Criteria**:
- [ ] A `HermesCommandError` (or equivalent) carries `code`, `message` and the command id
- [ ] Existing callers still receive an `Error` instance
- [ ] PTT, rate limit and reconnect paths have tests for the code value
- [ ] Exported from `@hermes/shared-auth`

**Files to Create/Edit**:
- `packages/shared-auth/src/WebSocketProvider.tsx`
- `packages/shared-auth/src/useWebSocket.ts`
- `packages/shared-auth/src/index.ts`

**Doc Reference**: contract plan §6.3, daemon error codes

---

### [ ] Task 4.1.5: Radio types and API proxy in `@hermes/api`

**Description**: Add the daemon's `RadioState`, `RadioProfile`,
`RadioSettings` and `RadioControl` shapes as the canonical frontend types.
Add app-local route handlers that proxy the REST calls with the session
cookie; never call the daemon's REST from the browser without the same-origin
proxy.

**Acceptance Criteria**:
- [ ] Types match `api/spec/api-rest.yaml` and `api-ws.yaml` field names
- [ ] `getRadioState`, `listProfiles`, `getSettings` helpers use the existing dual-mode client
- [ ] `GET /api/radio/state`, `GET /api/radio/profiles`, `GET /api/radio/settings` proxy routes
- [ ] 401/403/422 problem details are passed through with their `code`
- [ ] No role decisions in the Next.js proxy routes; the daemon is the authority
- [ ] Unit tests for normalization and error mapping

**Files to Create/Edit**:
- `packages/api/src/types.ts`
- `packages/api/src/index.ts`
- `apps/hermes-radio/src/app/api/radio/state/route.ts`
- `apps/hermes-radio/src/app/api/radio/profiles/route.ts`
- `apps/hermes-radio/src/app/api/radio/settings/route.ts`

**Doc Reference**: ADR-001, daemon `docs/API-REFERENCE.md`

---

### [ ] Task 4.1.6: Shell entry and deployment wiring

**Description**: Add the app to the shell selector and to the deployment
scripts, nginx and systemd, behind a feature flag until acceptance. The shell
card landed with the scaffold; the deploy wiring is still pending.

**Acceptance Criteria**:
- [x] Shell shows a "Radio" card when `NEXT_PUBLIC_ENABLE_RADIO=true` (also on in development)
- [x] The card links to the runtime-derived app origin on port 4003 (port-based model, not `/radio`)
- [ ] nginx config forwards `/ws` to `https://127.0.0.1:8080/api/v2/ws` with the original `Host` (including port) and long read timeout
- [ ] systemd unit runs the standalone server on internal port 4103 (public 4003)
- [ ] Deploy/rollback scripts include the app without changing the other apps
- [x] README architecture and ports table updated

**Files to Create/Edit**:
- `apps/hermes-shell/src/app/page.tsx`
- `deploy/nginx/hermes-frontend-radio.conf`
- `deploy/systemd/hermes-frontend-radio.service`
- `scripts/deploy-frontend.sh` / `scripts/rollback-*.sh`
- `README.md`

**Doc Reference**: ADR-007, ADR-008, contract plan §6

---

## Week 11: Control Loop and PTT

### [ ] Task 4.2.1: `RadioProvider` state reducer

**Description**: Subscribe to `radio.state`, apply snapshots and partial
events, and expose the selected profile, capability list, meters and a command
dispatcher. Keep the state app-local; do not add Redux.

**Acceptance Criteria**:
- [ ] Snapshot replaces state; partial events merge only the fields present
- [ ] `seq` gaps trigger a re-subscribe and a fresh snapshot
- [ ] Reconnect resets transient errors and refetches profiles/settings
- [ ] No derived value duplicates a daemon field (e.g. no separate TX boolean)
- [ ] Reducer unit tests cover snapshot, partial, reconnect and malformed payloads
- [ ] Provider exposes `connectionState`, `hello.role`, `state`, `profiles`, `controls`, `send`

**Files to Create/Edit**:
- `apps/hermes-radio/src/providers/RadioProvider.tsx`
- `apps/hermes-radio/src/providers/radioReducer.ts`
- `apps/hermes-radio/src/providers/radioReducer.test.ts`

**Doc Reference**: ADR-006, contract plan §6.2

---

### [ ] Task 4.2.2: Tuning controls

**Description**: Frequency display, step up/down, direct entry, band presets
and mode selector. Optimistic while dragging/typing, reconciled from
`radio.state`, reverted on error.

**Acceptance Criteria**:
- [ ] Dial shows Hz/kHz with the same grouping on all devices
- [ ] Step choices from `RadioSettings.step_hz` and common values (10, 100, 1 k, 5 k, 9 k, 10 k)
- [ ] Direct entry accepts kHz and Hz and validates before sending
- [ ] Band presets use the station's mode/step conventions and do not overwrite a digital profile silently
- [ ] Mode list shows the daemon's enum; digital-only modes are shown read-only in v1
- [ ] `radio.set` errors restore the last confirmed value and announce the error
- [ ] Keyboard arrows and page up/down work on desktop; no hover dependency
- [ ] Component tests at 800×480 and 390×844

**Files to Create/Edit**:
- `apps/hermes-radio/src/components/VfoDial.tsx`
- `apps/hermes-radio/src/components/BandModeBar.tsx`
- `apps/hermes-radio/src/hooks/useTune.ts`
- `apps/hermes-radio/src/hooks/useTune.test.ts`

**Doc Reference**: contract plan §4 Must, §6.6

---

### [ ] Task 4.2.3: PTT state machine and watchdog

**Description**: Hold-to-talk plus a latch mode, with every release path from
the contract plan. PTT must work control-only, without an audio session.

**Acceptance Criteria**:
- [ ] Pointer down keys; pointer up/cancel/leave/lost capture releases
- [ ] Window blur, tab hidden, `pagehide`, `beforeunload`, socket close and 180 s watchdog release
- [ ] Local audio is muted immediately on release; the command is not awaited
- [ ] No automatic retry on `rate_limited`; a countdown is shown
- [ ] `no_ptt`/`busy` shows "another operator is transmitting" and leaves the button released
- [ ] A successful command that never produces `radio.state.tx` shows a "station did not key" error
- [ ] Reconnect never re-keys
- [ ] Latch mode has a visible "TX" state and Escape/Stop releases
- [ ] Unit tests cover every release path and the watchdog with fake timers

**Files to Create/Edit**:
- `apps/hermes-radio/src/hooks/usePtt.ts`
- `apps/hermes-radio/src/hooks/usePtt.test.ts`
- `apps/hermes-radio/src/components/PttButton.tsx`
- `apps/hermes-radio/src/components/PttButton.test.tsx`

**Doc Reference**: contract plan §6.3, daemon `radio.ptt` ownership

---

### [ ] Task 4.2.4: Meter and status strip

**Description**: S-meter, SWR, forward/reflected power, protection state,
profile and TX/RX. Missing readings render as "—", never zero.

**Acceptance Criteria**:
- [ ] S-meter maps `s_meter_db` to S1–S9+ scale with a text readout
- [ ] SWR and power are null-safe and update from `radio.state`
- [ ] `protection: true` shows a prominent reset action (`radio.reset_protection`)
- [ ] TX/RX tag follows the daemon, not local PTT state
- [ ] Layout fits 800×480 without scrolling the status strip
- [ ] Accessible labels and `aria-live` for protection/TX changes

**Files to Create/Edit**:
- `apps/hermes-radio/src/components/StatusStrip.tsx`
- `apps/hermes-radio/src/components/MeterBar.tsx`
- `apps/hermes-radio/src/components/ProtectionBanner.tsx`

**Doc Reference**: contract plan §4 Must, `RadioState` schema

---

### [ ] Task 4.2.5: Profile selector

**Description**: List profiles from REST, select with
`radio.select_profile`, and indicate the active one from `radio.state`.
Read-only in v1; no editing.

**Acceptance Criteria**:
- [ ] Profiles show index, frequency and mode (no invented names)
- [ ] Active profile is disabled/marked; selecting another sends the command
- [ ] A failed selection restores the previous active profile
- [ ] List refreshes when `active_profile` changes or on reconnect
- [ ] Works control-only and for `readonly` role (disabled controls, visible list)

**Files to Create/Edit**:
- `apps/hermes-radio/src/components/ProfilePicker.tsx`
- `apps/hermes-radio/src/hooks/useProfiles.ts`

**Doc Reference**: contract plan §3 G4/G5, `RadioProfile` schema

---

## Week 12: Audio over WebRTC

### [ ] Task 4.3.1: `useRadioAudio` receive path

**Description**: Create the peer connection, gather ICE, send `rtc.offer`
with `rx: true`, attach the remote track, and handle stop/reconnect. RX must
start only from a user gesture.

**Acceptance Criteria**:
- [ ] `Listen` creates one recvonly transceiver and waits for ICE gathering complete
- [ ] Answer is applied with `setRemoteDescription({type:'answer'})`
- [ ] Remote track plays through an `<audio autoplay playsinline>` element
- [ ] `play()` is attempted inside the gesture; iOS failure shows a second tap target
- [ ] `Stop` calls `rtc.close`, closes the peer connection and clears the element
- [ ] Socket close/reconnect tears down and can renegotiate cleanly
- [ ] `not_supported` (no WebRTC build) shows an explanatory state
- [ ] No microphone permission prompt for RX-only or control-only

**Files to Create/Edit**:
- `apps/hermes-radio/src/hooks/useRadioAudio.ts`
- `apps/hermes-radio/src/hooks/useRadioAudio.test.ts`
- `apps/hermes-radio/src/components/AudioControls.tsx`

**Doc Reference**: contract plan §6.4, daemon `docs/RTP-AUDIO.md`

---

### [ ] Task 4.3.2: Transmit audio and renegotiation

**Description**: Request the microphone only on an explicit "Enable
transmit", add the track, renegotiate with `rx:true, tx:true`, keep it muted
until PTT succeeds, and cap Opus to a sensible radio bitrate.

**Acceptance Criteria**:
- [ ] `getUserMedia` uses mono and disables echo cancellation, noise suppression and AGC
- [ ] Permission denial leaves the app usable in RX/control-only mode
- [ ] Track is muted until `radio.ptt` succeeds; muted again immediately on release
- [ ] Renegotiation works from an existing RX session and from a fresh session
- [ ] Opus sender parameters cap around 32 kbit/s and use mono
- [ ] Track and stream are stopped on disable/unmount
- [ ] Tests use a fake peer connection and fake media stream

**Files to Create/Edit**:
- `apps/hermes-radio/src/hooks/useRadioAudio.ts`
- `apps/hermes-radio/src/hooks/useRadioPtt.ts`
- `apps/hermes-radio/src/hooks/useRadioPtt.test.ts`

**Doc Reference**: contract plan §6.4, daemon `rtc.offer` args

---

### [ ] Task 4.3.3: Device audio modes

**Description**: Let the operator choose browser audio or station headset.
The sBitx local target defaults to the station headset and must not open a
peer connection unless browser audio is selected.

**Acceptance Criteria**:
- [ ] Setup screen offers "Browser audio" and "Station headset / control only"
- [ ] Control-only mode can key PTT and operate every non-audio feature
- [ ] The choice persists per device (localStorage) and can be changed later
- [ ] Detection is explicit, not a user-agent sniff
- [ ] PC desktop gets an audio output device picker when `setSinkId` exists
- [ ] Tests cover the control-only path

**Files to Create/Edit**:
- `apps/hermes-radio/src/app/connect/page.tsx`
- `apps/hermes-radio/src/hooks/useAudioPreference.ts`
- `apps/hermes-radio/src/components/AudioDevicePicker.tsx`

**Doc Reference**: contract plan §2 targets, ADR-009

---

### [ ] Task 4.3.4: Reconnect and session lifecycle

**Description**: A dropped socket or expired session must never leave audio
or TX in a stale state.

**Acceptance Criteria**:
- [ ] On socket close: stop TX, mute the mic, close the peer connection, show a banner
- [ ] On 1008/session expiry: clear audio, route to login, do not retry the command
- [ ] On reconnect: resubscribe, refetch profiles/settings, never auto-rekey
- [ ] Audio is renegotiated only after an explicit Listen/enable action
- [ ] E2E test simulates a socket close while the PTT button is held

**Files to Create/Edit**:
- `apps/hermes-radio/src/hooks/useStationSession.ts`
- `apps/hermes-radio/src/providers/RadioProvider.tsx`
- `apps/hermes-radio/e2e/session.spec.ts`

**Doc Reference**: contract plan §6.3/§6.4, daemon `hermes.v1` lifecycle

---

## Week 13: Rig Controls and Spectrum

### [ ] Task 4.4.1: `useRigControls` capability-driven controls

**Description**: Fetch `rig.controls`, build the visible control set, and
watch only those names. The UI must not hardcode a rig model.

**Acceptance Criteria**:
- [ ] Controls are grouped by kind (`levels`, `funcs`, `parms`) and sorted by the daemon's order
- [ ] Float levels get sliders over min/max/step; integer levels get steppers; funcs get switches
- [ ] Read-only controls render as values, not disabled switches
- [ ] The core set is visible first; the rest live behind "More controls"
- [ ] `rig.watch` sends the union of visible control names (≤32) once per view change
- [ ] Slider changes are coalesced to ≤10/s and send a final value on release
- [ ] Absent controls are absent, never placeholders
- [ ] Values from `radio.rig` update widgets without fighting a slider in use
- [ ] Errors from `rig.set` restore the confirmed value and show the control name

**Files to Create/Edit**:
- `apps/hermes-radio/src/hooks/useRigControls.ts`
- `apps/hermes-radio/src/components/ControlsSheet.tsx`
- `apps/hermes-radio/src/components/controls/LevelControl.tsx`
- `apps/hermes-radio/src/components/controls/FuncControl.tsx`
- `apps/hermes-radio/src/components/controls/ParmControl.tsx`
- `apps/hermes-radio/src/app/controls/page.tsx`

**Doc Reference**: contract plan §5 D1, daemon `docs/API-WS-REFERENCE.md` `rig.*`

---

### [ ] Task 4.4.2: Spectrum and waterfall

**Description**: Consume binary kind 3 frames through the shared provider and
draw a canvas spectrum/waterfall, capped and paused when hidden.

**Acceptance Criteria**:
- [ ] 12-byte little-endian header parsed once; bins converted with `start_hz`/`bin_hz`
- [ ] Canvas max 20 fps; requestAnimationFrame paused on `visibilitychange`
- [ ] Subscription and RAF stop when the panel is closed or unmounted
- [ ] Frequency axis follows the dial and LSB/USB orientation
- [ ] No unbounded history growth; memory stays flat over 10 minutes
- [ ] Graceful empty state when spectrum is unavailable
- [ ] Unit tests for header parsing and bin-to-pixel mapping

**Files to Create/Edit**:
- `packages/shared-auth/src/WebSocketProvider.tsx`
- `apps/hermes-radio/src/components/Spectrum.tsx`
- `apps/hermes-radio/src/lib/spectrum.ts`
- `apps/hermes-radio/src/lib/spectrum.test.ts`

**Doc Reference**: contract plan §6.5, daemon binary frame spec

---

### [ ] Task 4.4.3: Keyboard shortcuts and accessibility

**Description**: Desktop shortcuts and a fully usable touch/keyboard path.

**Acceptance Criteria**:
- [ ] Arrows tune; PageUp/PageDown step band presets; Space is hold-to-talk in latch-off mode
- [ ] Escape releases TX from anywhere
- [ ] Shortcuts are disabled while typing in an input
- [ ] Every control has a visible focus ring and an accessible name
- [ ] PTT has `aria-pressed` and is operable by keyboard
- [ ] Screen-reader announcements for TX, protection and connection loss
- [ ] Lighthouse accessibility ≥ 95 on the operating screen

**Files to Create/Edit**:
- `apps/hermes-radio/src/hooks/useHotkeys.ts`
- `apps/hermes-radio/src/components/PttButton.tsx`
- `apps/hermes-radio/src/app/layout.tsx` (skip link / landmarks)

**Doc Reference**: ADR-008 touch-first rules, contract plan §6.6

---

## Week 14: Device Pass, PWA and Release

### [ ] Task 4.5.1: sBitx 800×480 pass

**Description**: Run the built app in Chromium kiosk on the sBitx and fix the
touch layout.

**Acceptance Criteria**:
- [ ] No horizontal scroll at 800×480; dial, meters, PTT and status all visible
- [ ] Every target ≥44×44 px; on-screen keyboard works for frequency entry
- [ ] No hover-only affordance; long-press not required for core actions
- [ ] Control-only mode is the default and uses the station headset
- [ ] CPU/memory stay within the frontend budget during RX and TX
- [ ] A full QSO is possible with the kiosk alone

**Files to Create/Edit**:
- `apps/hermes-radio/src/app/globals.css` / responsive components
- `docs/testing/radio-device-pass.md`

**Doc Reference**: ADR-008, contract plan §6.6

---

### [ ] Task 4.5.2: Desktop and mobile pass

**Acceptance Criteria**:
- [ ] Desktop: wide layout, side control panel, audio device picker, keyboard shortcuts
- [ ] Android Chrome: hold-to-talk, RX/TX, PWA install, wake lock, safe areas
- [ ] iOS Safari: gesture-unlocked audio, mic permission, PWA install, background/foreground recovery
- [ ] Portrait 390×844 and landscape 844×390 both usable
- [ ] No user-agent branching in components; only capability checks

**Files to Create/Edit**:
- `apps/hermes-radio/src/app/globals.css`
- `apps/hermes-radio/public/manifest.webmanifest`
- `apps/hermes-radio/public/sw.js`
- `docs/testing/radio-device-pass.md`

**Doc Reference**: ADR-009, contract plan §6.6

---

### [ ] Task 4.5.3: E2E with a fake station

**Description**: Playwright tests against a fake `hermes.v1` WebSocket and a
fake `RTCPeerConnection`, so CI does not need a real radio.

**Acceptance Criteria**:
- [ ] Fake server sends `hello`, `radio.state`, `radio.rig`, replies and errors
- [ ] Tests: connect, tune, mode, profile, PTT success/failure, watchdog, reconnect, role `readonly`
- [ ] Test: PTT is released on tab hide and socket close
- [ ] Test: controls are built from `rig.controls`, including an empty capability list
- [ ] Test: WebRTC `not_supported` state
- [ ] No test keys a real transmitter

**Files to Create/Edit**:
- `apps/hermes-radio/e2e/fake-station.ts`
- `apps/hermes-radio/e2e/radio.spec.ts`
- `apps/hermes-radio/playwright.config.ts`

**Doc Reference**: contract plan §8 acceptance list

---

### [ ] Task 4.5.4: Release and rollback

**Acceptance Criteria**:
- [ ] Built ARM64 app deployed to the station and reachable at `:4003`
- [ ] Shell card enabled with `NEXT_PUBLIC_ENABLE_RADIO=true`
- [ ] Rollback disables the card and leaves `tune.html` / `spectrum.html` available
- [ ] README documents ports, deploy commands and the control-only mode
- [ ] Known limitations and the daemon version are recorded
- [ ] No open P0/P1 daemon gap remains for the voice-only scope

**Files to Create/Edit**:
- `README.md`
- `scripts/deploy-frontend.sh`
- `scripts/rollback-sbitx.sh`
- `docs/phase-4-progress.md`

**Doc Reference**: contract plan §7 Phase 7

---

## Definition of Done

- [ ] v1 scope in the contract plan §4 is met; nothing from the non-goals list shipped
- [ ] PTT safety tests pass on all three devices and on network loss
- [ ] A real voice contact works on sBitx, desktop and mobile
- [ ] The app consumes only `hermes.v1`, REST and WebRTC; no private protocol
- [ ] `rig.controls` drives the control sheet; no rig model table
- [ ] Unit, component and E2E tests pass; typecheck/lint/build clean
- [ ] Bundle and Pi resource budgets are measured and recorded
- [ ] The component split decision is written down after the device pass
