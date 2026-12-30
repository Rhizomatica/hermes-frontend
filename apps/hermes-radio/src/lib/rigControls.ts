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
  /** Valid discrete choices; when present the control is a fixed-choice
   * selector. Null means a free-range slider/stepper. */
  choices?: number[] | null;
  settable: boolean;
  value: number | boolean | null;
  /** True when the same name appears under more than one kind (e.g. an
   * IC-7100 `NR` reported as both level and func). Such a control cannot be
   * read or set unambiguously, so it is disabled and shown as unknown. */
  conflicting?: boolean;
  /** True when the last read failed; the value is stale or absent. */
  unavailable?: boolean;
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

/**
 * Temporary read-only guard for discrete controls whose valid choices the
 * daemon does not yet report via `rig.controls` `choices`. Until radiod sends
 * `choices`, stepping a free-range integer control can land on a value the rig
 * rejects (e.g. the sBitx AGC maps `4` → Off). Remove each name here as the
 * daemon starts reporting its `choices` — see PR #19 review (rafael2k).
 */
const DISCRETE_PENDING_CHOICES = new Set(['AGC']);

/**
 * Build the control model from a `rig.controls` reply, in the daemon's order
 * (levels, then functions, then parameters, each by name). Values start null
 * and are filled in by {@link applyRigValues} once the rig is read.
 *
 * A name reported under more than one kind is disabled (the wire API keys
 * read/set by name only, so it cannot be addressed unambiguously). A discrete
 * control whose `choices` the daemon has not reported yet is likewise left
 * read-only.
 */
export function controlsFromCapabilities(infos: readonly RigControlInfo[]): RigControl[] {
  const occurrences = new Map<string, number>();
  for (const info of infos) occurrences.set(info.name, (occurrences.get(info.name) ?? 0) + 1);

  return infos.map((info) => {
    const conflicting = (occurrences.get(info.name) ?? 0) > 1;
    const pendingChoices = info.choices == null && DISCRETE_PENDING_CHOICES.has(info.name);
    return {
      name: info.name,
      kind: info.kind,
      range: rangeFor(info),
      choices: info.choices ?? null,
      settable: info.set && !conflicting && !pendingChoices,
      conflicting,
      value: null,
    };
  });
}

/** The readable control names, in capability order, for `rig.get`/`rig.watch`. */
export function readableNames(infos: readonly RigControlInfo[]): string[] {
  const names = infos.filter((info) => info.get).map((info) => info.name);
  return [...new Set(names)];
}

/**
 * Apply live values (from `rig.get` / `radio.rig`) to the control model,
 * matching by name. Controls the rig cannot read keep their previous value,
 * and conflicting (multi-kind) names are left untouched because their value
 * cannot be resolved unambiguously.
 */
export function applyRigValues(controls: readonly RigControl[], values: RigValues | null): RigControl[] {
  if (!values) return [...controls];
  return controls.map((control) => {
    if (control.conflicting) return control;
    const read = readRigValue(values, control.name);
    // A value must match the control's kind and type. A name the daemon
    // reports under the wrong bucket (or with the wrong shape) is ignored
    // rather than applied, so it cannot corrupt the control's value.
    const applies =
      read?.kind === control.kind &&
      (control.kind === 'func' ? typeof read.value === 'boolean' : Number.isFinite(read.value));
    return applies ? { ...control, value: read.value } : control;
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

/** The set of control names present in a rig-value payload. */
export function namesInRigValues(values: RigValues | null | undefined): Set<string> {
  if (!values) return new Set();
  return new Set([
    ...Object.keys(values.levels ?? {}),
    ...Object.keys(values.funcs ?? {}),
    ...Object.keys(values.parms ?? {}),
  ]);
}

/** Remove the given names from every bucket of a rig-value payload. */
export function dropRigNames(values: RigValues | null, names: readonly string[]): RigValues {
  if (!values) return { levels: {}, funcs: {}, parms: {} };
  if (names.length === 0) return values;
  const drop = new Set(names);
  const filter = <T>(record: Record<string, T> | undefined): Record<string, T> => {
    const next: Record<string, T> = {};
    for (const [key, value] of Object.entries(record ?? {})) {
      if (!drop.has(key)) next[key] = value;
    }
    return next;
  };
  return { levels: filter(values.levels), funcs: filter(values.funcs), parms: filter(values.parms) };
}

/** Clamp a value into the control's advertised range. */
export function clampToRange(value: number, range: RigControl['range']): number {
  if (range && range.min != null && value < range.min) return range.min;
  if (range && range.max != null && value > range.max) return range.max;
  return value;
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
