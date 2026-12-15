# Rig controls — seed vocabulary drift

**Date**: 2026-12-15
**Status**: Open — daemon work required
**Related**: `apps/hermes-radio/src/lib/rigControls.ts`, `apps/hermes-radio/src/hooks/useRigControls.ts`

## Summary

`useRigControls` discovers rig controls by probing a hardcoded seed
(`RIG_CONTROL_SEED`) with `rig.get`, because the daemon does not yet expose a
`rig.controls` capability command (contract-plan gap **G1**). That seed is a
stopgap and has already drifted from what the daemon actually reports.

The daemon's C layer and Go binding already enumerate capabilities internally
(`radio_controls_enumerate`, `radio_controls_caps_json`, `Controls()`); only the
`hermes.v1` command + spec + reference + tests are missing (daemon task **D1**).

## The mismatch

The canonical sBitx backend (`sbitx/sbitx_core.c` `sb_enumerate_controls`)
reports these controls:

`AF`, `RF`, `MICGAIN`, `RFPOWER`, `AGC`, `STRENGTH`, `SWR`,
`RFPOWER_METER_WATTS`, `NR`, `COMP`

The frontend seed differs:

- **Missing** (real controls the UI will never show): `AGC`, `SWR`,
  `RFPOWER_METER_WATTS`.
- **Wrong names** (seed has, rig does not): `NB`, `SQUELCH`, `VOXGAIN`,
  `NOTCHF`, `PREAMP`, `ATT`, `VOX`, `TUNER`, `RIT`, `XIT`, `ANF`, `APF`,
  `KEYER`, `BACKLIGHT`, `ANN`.
- **Mis-flagged**: `NB` is marked `core` in the seed, but the sBitx has `NR`
  (also non-core in the seed) — so the core function switches render wrong.
- **Settable-only controls are invisible**: discovery uses `rig.get`, which the
  daemon refuses with `not_supported` for controls that are settable but not
  readable (e.g. `TUNER`).

## Recommendation

1. Implement `rig.controls` in the daemon (G1 / D1). The capability data already
   exists on the C/Go side; only the command surface is missing.
2. Remove `RIG_CONTROL_SEED` and drive the control sheet from the real
   capability list (name, kind, float/int, get/set, min/max/step).
3. Do not grow the seed further — it is per-rig hardcoding, which the contract
   plan explicitly forbids ("no model table", `REMOTE-UI-PLAN.md §2.5`).

## Not a protocol gap

The frontend uses only commands and topics the daemon already implements
(`rig.get`/`rig.set`/`rig.watch`, `radio.set`, `radio.ptt`,
`radio.select_profile`, `radio.reset_protection`, `rtc.*`, and the
`radio.state`/`radio.rig` topics). The seed is the only place the frontend
carries daemon-shaped data it should be asking for instead.
