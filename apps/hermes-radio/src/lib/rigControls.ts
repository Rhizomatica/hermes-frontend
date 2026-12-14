import type { RigControlKind, RigValues } from '@hermes/api';

/**
 * Rig-control model and seed vocabulary.
 *
 * The daemon has no `rig.controls` command yet (gap G1 in the contract plan),
 * so the app cannot enumerate a rig's controls, ranges or settability. Until
 * that lands, this module carries a small, documented seed of well-known
 * Hamlib token names (radiod's control vocabulary, `radio/radio_controls.h`)
 * that the UI probes with `rig.get`. A control the rig does not report is
 * absent, never rendered as a disabled placeholder.
 *
 * The seed's `kind` and `range` are hints only: `rig.get`/`radio.rig` place
 * each value under the bucket of its real kind (`levels`/`funcs`/`parms`), and
 * that is authoritative.
 */

/** How a level or parameter value is rendered and edited. */
export interface RigControlRange {
  /** Continuous float (slider) vs integer (stepper). */
  float: boolean;
  min: number;
  max: number;
  step: number;
}

/** A candidate control from the seed vocabulary. */
export interface RigControlSeed {
  name: string;
  kind: RigControlKind;
  /** Rendering hint for levels/parameters; absent for functions (switches). */
  range?: RigControlRange;
  /** False for read-only controls (e.g. meters). Defaults to true. */
  settable?: boolean;
  /** Shown in the primary list rather than behind "More controls". */
  core?: boolean;
}

/** A discovered control: seed metadata merged with the live value. */
export interface RigControl {
  name: string;
  kind: RigControlKind;
  range: RigControlRange | null;
  settable: boolean;
  value: number | boolean | null;
  core: boolean;
}

const FLOAT = (min: number, max: number, step: number): RigControlRange => ({
  float: true,
  min,
  max,
  step,
});

const INT = (min: number, max: number, step: number): RigControlRange => ({
  float: false,
  min,
  max,
  step,
});

/**
 * Seed vocabulary, ordered for the UI. `kind`/`range` mirror the daemon's
 * stub and Hamlib conventions; discovery is authoritative. Replace this seed
 * with `rig.controls` once the daemon exposes it.
 */
export const RIG_CONTROL_SEED: readonly RigControlSeed[] = [
  { name: 'RFPOWER', kind: 'level', range: FLOAT(0, 1, 0.01), core: true },
  { name: 'AF', kind: 'level', range: FLOAT(0, 1, 0.01), core: true },
  { name: 'RF', kind: 'level', range: FLOAT(0, 1, 0.01), core: true },
  { name: 'MICGAIN', kind: 'level', range: FLOAT(0, 1, 0.01) },
  { name: 'SQUELCH', kind: 'level', range: FLOAT(0, 1, 0.01) },
  { name: 'VOXGAIN', kind: 'level', range: FLOAT(0, 1, 0.01) },
  { name: 'NOTCHF', kind: 'level', range: FLOAT(0, 1, 0.01) },
  { name: 'PREAMP', kind: 'level', range: INT(0, 20, 10) },
  { name: 'ATT', kind: 'level', range: INT(0, 30, 10) },
  { name: 'STRENGTH', kind: 'level', range: INT(-54, 60, 1), settable: false },
  { name: 'NB', kind: 'func', core: true },
  { name: 'COMP', kind: 'func' },
  { name: 'VOX', kind: 'func' },
  { name: 'TUNER', kind: 'func' },
  { name: 'RIT', kind: 'func' },
  { name: 'XIT', kind: 'func' },
  { name: 'NR', kind: 'func' },
  { name: 'ANF', kind: 'func' },
  { name: 'APF', kind: 'func' },
  { name: 'KEYER', kind: 'func' },
  { name: 'BACKLIGHT', kind: 'parm', range: FLOAT(0, 1, 0.01) },
  { name: 'ANN', kind: 'parm', range: INT(0, 1, 1) },
];

/** Look up a seed entry by name (case-sensitive, as Hamlib spells it). */
export function seedFor(name: string): RigControlSeed | undefined {
  return RIG_CONTROL_SEED.find((entry) => entry.name === name);
}

/**
 * Read one control's value and kind from a `radio.rig`/`rig.get` payload.
 * Returns null when the name is not present.
 */
export function readRigValue(
  values: RigValues | null | undefined,
  name: string,
): { kind: RigControlKind; value: number | boolean } | null {
  if (!values) return null;
  if (values.levels && name in values.levels) {
    return { kind: 'level', value: values.levels[name] };
  }
  if (values.funcs && name in values.funcs) {
    return { kind: 'func', value: values.funcs[name] };
  }
  if (values.parms && name in values.parms) {
    return { kind: 'parm', value: values.parms[name] };
  }
  return null;
}

/** Merge two rig-value payloads; later values win per control. */
export function mergeRigValues(a: RigValues | null, b: RigValues | null): RigValues {
  return {
    levels: { ...(a?.levels ?? {}), ...(b?.levels ?? {}) },
    funcs: { ...(a?.funcs ?? {}), ...(b?.funcs ?? {}) },
    parms: { ...(a?.parms ?? {}), ...(b?.parms ?? {}) },
  };
}

/**
 * Build the visible control list from the live values and the seed. Only
 * controls present in `values` are returned; the seed supplies kind/range
 * fallbacks and the core/read-only flags. Ordered: core first, then by the
 * seed's order.
 */
export function buildControls(
  values: RigValues | null,
  seed: readonly RigControlSeed[] = RIG_CONTROL_SEED,
): RigControl[] {
  if (!values) return [];

  const controls: RigControl[] = [];
  for (const entry of seed) {
    const read = readRigValue(values, entry.name);
    if (!read) continue;
    controls.push({
      name: entry.name,
      kind: read.kind,
      range: entry.range ?? null,
      settable: entry.settable !== false,
      value: read.value,
      core: entry.core === true,
    });
  }

  return controls.sort((a, b) => Number(b.core) - Number(a.core));
}

/** All distinct seed names, in seed order (the candidate probe list). */
export function seedNames(seed: readonly RigControlSeed[] = RIG_CONTROL_SEED): string[] {
  return seed.map((entry) => entry.name);
}

/**
 * Format a level/parameter value for display: floats keep up to two decimals
 * (trailing zeros trimmed), integers are rounded. Returns an em dash for a
 * non-numeric value.
 */
export function formatRigNumber(value: number | boolean | null, range: RigControlRange | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (range?.float) return value.toFixed(2).replace(/\.?0+$/, '');
  return String(Math.round(value));
}
