import type { RigControlInfo, RigControlKind, RigValues } from '@hermes/api';

/**
 * Rig-control model and the `rig.controls` capability list.
 *
 * The daemon's `rig.controls` command returns the rig's own controls — name,
 * kind (level/func/parm), type (float/int/bool), whether each can be read or
 * set, and its range — so the UI never hardcodes a rig model. `buildControls`
 * merges that capability list with the live values from `radio.rig` /
 * `rig.get` into the widget list the controls sheet renders.
 */

/** How a level or parameter value is rendered and edited. */
export interface RigControlRange {
  /** Continuous float (slider) vs integer (stepper). */
  float: boolean;
  min: number;
  max: number;
  step: number;
}

/** A control the rig exposes: its capability merged with the live value. */
export interface RigControl {
  name: string;
  kind: RigControlKind;
  range: RigControlRange | null;
  settable: boolean;
  value: number | boolean | null;
}

/**
 * Read one control's value from a `radio.rig`/`rig.get` payload. Returns null
 * when the name is not present.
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
 * Build the widget list from the rig's capability list and the live values.
 * The daemon orders `rig.controls` (levels, then functions, then parameters,
 * each by name), which is preserved here. A control without a current value
 * (a settable-only control, or before the first watch tick) has `value: null`.
 */
export function buildControls(infos: RigControlInfo[], values: RigValues | null): RigControl[] {
  return infos.map((info) => {
    const read = values ? readRigValue(values, info.name) : null;
    return {
      name: info.name,
      kind: info.kind,
      range: toRange(info),
      settable: info.set,
      value: read ? read.value : null,
    };
  });
}

/** Map a capability entry to its edit range; null for funcs and rangeless values. */
function toRange(info: RigControlInfo): RigControlRange | null {
  if (info.kind === 'func' || info.min == null || info.max == null) return null;
  // The daemon reports step 0 (or null) as "any value within the range"; give
  // the widget a sane granularity so the slider/stepper stays usable.
  const step = info.step && info.step > 0 ? info.step : info.type === 'float' ? 0.01 : 1;
  return { float: info.type === 'float', min: info.min, max: info.max, step };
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
