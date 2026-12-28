# Radio operating page — always-visible levels layout

**Date**: 2026-12-28
**Status**: Planned
**Related**: `apps/hermes-radio/src/app/page.tsx`, `apps/hermes-radio/src/app/globals.css`,
`apps/hermes-radio/src/components/RigControlsPanel.tsx`, `apps/hermes-radio/src/components/ControlsSheet.tsx`,
`apps/hermes-radio/src/hooks/useAudioPreference.ts`, `apps/hermes-radio/src/components/AudioControls.tsx`

## Summary

Rework the radio operating page so the operator can always reach frequency,
mode, and the four audio/RF levels without scrolling or expanding a panel.
Prioritised for Artur's desktop, then validated at 640×480. Rafael owns the
measurement API and its tests; this task is the frontend layout and control
separation only.

## Goals

1. Frequency, mode, and levels always easy to find (fixed, non-scrolling).
2. Four distinct controls: **TX power (%)**, **RX gain**, **station volume**,
   **browser volume**.
3. Keep the **RF waterfall** and the **WebRTC audio RX/TX waterfalls** distinct.
4. Still usable at 640×480.

## Current state

| Control | Location today | Problem |
| --- | --- | --- |
| Frequency | `VfoDial`, fixed `dial` area | visible |
| Mode | `BandModeBar`, scrollable `tools` sidebar | scrolls away |
| TX power % | `DriveControl` (RFPOWER), inside the `Collapsible` rig panel | hidden until expanded |
| RX gain (RF) | `ControlsSheet` "Levels", same `Collapsible` | collapsed + mixed |
| Station volume (AF) | `ControlsSheet` "Levels" (label `rigAF · Radio speaker/headphones`) | collapsed + mixed |
| Browser volume | absent | `<audio>.volume` never set |
| Waterfalls | two `Spectrum` (RF passband + WebRTC audio), `radio-spectra` grid | already distinct + labelled |

Root cause: everything except frequency, the waterfalls, and PTT lives in the
**scrollable** `tools` sidebar, and the rig controls are additionally behind a
`Collapsible`.

## Assumptions (recommended defaults — confirm before/while building)

1. **Station volume = rig `AF`** (drives the station speaker/headphones);
   **RX gain = rig `RF`** (receive sensitivity); **TX power % = `RFPOWER`**.
   These map to the existing seed entries and labels (`rigAF`, `rigRF`, `drive`).
2. **Browser volume** is client-side only — the WebRTC `<audio>` element's
   `volume` (0–1), persisted per device, default 100%, independent of the rig.
3. **Levels strip placement**: a new fixed row between the dial/spectra area and
   the `talk` footer (option (a)), leaving PTT/status clean.
4. **Mode placement**: promoted out of the scrollable sidebar into the dial
   header area near `VfoDial`.

## Changes

### 1. Browser volume (new feature, client-only)

- Add `volume` (number, 0–1) to `useAudioPreference`, persisted under
  `hermes.radio.volume` via `lib/preferences.ts` (reuse `readStored`/`writeStored`).
- Apply it to `audioRef.current.volume` in `page.tsx`, and re-apply on
  `useRadioAudio` reconnect (in `playAudio`/`onTrack`).
- New `BrowserVolume` control (slider in the style of `DriveControl`/`LevelControl`).
- Render only in `browser` audio mode (headset mode has no WebRTC audio).

### 2. Promote the four controls out of the Collapsible

- Surface `DriveControl` (TX power %) plus the `AF` and `RF` level controls and
  the new browser volume in a permanent, non-scrolling **levels strip**.
- Split `RigControlsPanel`/`ControlsSheet` so `AF` and `RF` are rendered in the
  strip while the rest (`MICGAIN`, `SQUELCH`, funcs, parms) stay in the collapsed
  panel.

### 3. Mode prominence

- Move `BandModeBar` (or a compact mode selector) out of the scrollable sidebar
  into the fixed dial/header area.

### 4. Waterfalls

- No change: the RF (`kind` passband) and WebRTC audio (`audio` prop) `Spectrum`s
  are already separate and labelled (`passband` / `audioSpectrum` / `txMic`).
  Ensure the new strip does not squeeze them (see CSS).

### 5. Layout / CSS (`globals.css`)

- Add a grid area for the levels strip so it sits outside `radio-scroll` /
  `radio-tools` overflow.
- Add a `@media (max-width: 600px)` / 640×480 pass so the strip wraps without
  hiding frequency, mode, or levels.

### 6. Tests

- `useAudioPreference.test.ts`: volume persistence (mirror existing coverage).
- `page.tsx`: assert the volume is applied to the `<audio>` element.
- Rig-control split: assert `AF`/`RF` render in the always-visible strip while
  other controls remain in the collapsed panel.

## Files

- `apps/hermes-radio/src/hooks/useAudioPreference.ts` — add `volume`.
- `apps/hermes-radio/src/components/AudioControls.tsx` or new `BrowserVolume.tsx` — volume slider.
- `apps/hermes-radio/src/components/RigControlsPanel.tsx` / `ControlsSheet.tsx` — split `AF`/`RF` out.
- `apps/hermes-radio/src/components/BandModeBar.tsx` + `page.tsx` — relocate mode + add levels strip.
- `apps/hermes-radio/src/app/page.tsx` — wire volume, move controls.
- `apps/hermes-radio/src/app/globals.css` — grid area + 640×480 rules.
- `apps/hermes-radio/messages/{en,pt,es}.json` — new keys (`browserVolume`, plus
  relabels `stationVolume` / `rxGain` / `txPower` if adopted).
