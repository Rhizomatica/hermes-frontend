import type { RigControlInfo, RigControlKind, RigValues } from '@hermes/api';

/**
 * Rig-control model, built from the daemon's `rig.controls` capability list.
 *
 * The daemon enumerates the rig's controls (name, kind, value type, whether
 * they can be read and set, and their range) without reading the rig; live
 * values arrive separately from `rig.get` and the `radio.rig` topic. The UI
 * is therefore driven entirely by the rig's own capability list — no seed
 * vocabulary, no per-model table.
 */

/** How a level or parameter value is rendered and edited. */
export interface RigControlRange {
  /** Continuous float (slider) vs integer (stepper). */
  float: boolean;
  min: number;
  max: number;
  step: number;
}

/** A discovered control: the daemon's capabilities plus its live value. */
export interface RigControl {
  name: string;
  kind: RigControlKind;
  range: RigControlRange | null;
  settable: boolean;
  value: number | boolean | null;
}

/**
 * The editing range for one capability entry. Functions have no range; a
 * level/parameter uses the rig's min/max/step. A missing or zero step is
 * normalised so widgets still move: floats step in hundredths of the span,
 * integers step by one.
 */
function rangeFor(info: RigControlInfo): RigControlRange | null {
  if (info.type === 'bool' || info.min == null || info.max == null) return null;
  const float = info.type === 'float';
  let step = info.step ?? 0;
  if (float) {
    if (step <= 0) step = (info.max - info.min) / 100;
  } else if (step <= 0) {
    step = 1;
  }
  return { float, min: info.min, max: info.max, step };
}

// The wire protocol addresses controls by name alone. An ambiguous name
// could write a level when the operator clicked a function (IC-7100 NB).
function uniqueControls(infos: readonly RigControlInfo[]) {
  const counts = new Map<string, number>();
  for (const { name } of infos) counts.set(name, (counts.get(name) ?? 0) + 1);
  return infos.filter(({ name }) => counts.get(name) === 1);
}

/**
 * Build the control model from a `rig.controls` reply, in the daemon's order
 * (levels, then functions, then parameters, each by name). Values start null
 * and are filled in by {@link applyRigValues} once the rig is read.
 */
export function controlsFromCapabilities(infos: readonly RigControlInfo[]): RigControl[] {
  return uniqueControls(infos).map((info) => ({
    name: info.name,
    kind: info.kind,
    range: rangeFor(info),
    // AGC modes are discrete and may have gaps in the advertised range.
    settable: info.set && info.name !== 'AGC',
    value: null,
  }));
}

/** The readable control names, in capability order, for `rig.get`/`rig.watch`. */
export function readableNames(infos: readonly RigControlInfo[]): string[] {
  return uniqueControls(infos).filter((info) => info.get).map((info) => info.name);
}

/**
 * Apply live values (from `rig.get` / `radio.rig`) to the control model,
 * matching by name. Controls the rig cannot read keep their previous value.
 */
export function applyRigValues(controls: readonly RigControl[], values: RigValues | null): RigControl[] {
  if (!values) return [...controls];
  return controls.map((control) => {
    const read = readRigValue(values, control.name);
    return read?.kind === control.kind && (control.kind === 'func'
      ? typeof read.value === 'boolean'
      : Number.isFinite(read.value))
      ? { ...control, value: read.value }
      : control;
  });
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
 * Format a level/parameter value for display: floats keep up to two decimals
 * (trailing zeros trimmed), integers are rounded. Returns an em dash for a
 * non-numeric value.
 */
export function formatRigNumber(value: number | boolean | null, range: RigControlRange | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (range?.float) return value.toFixed(2).replace(/\.?0+$/, '');
  return String(Math.round(value));
}
