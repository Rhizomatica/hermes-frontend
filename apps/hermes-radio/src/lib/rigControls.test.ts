import { describe, expect, it } from 'vitest';
import type { RigControlInfo, RigValues } from '@hermes/api';
import {
  buildControls,
  formatRigNumber,
  mergeRigValues,
  readRigValue,
} from './rigControls';

function info(partial: Partial<RigControlInfo> & { name: string }): RigControlInfo {
  return {
    kind: 'level',
    type: 'float',
    get: true,
    set: true,
    min: null,
    max: null,
    step: null,
    ...partial,
  };
}

describe('readRigValue', () => {
  it('reads a level', () => {
    expect(readRigValue({ levels: { AF: 0.5 } }, 'AF')).toEqual({ kind: 'level', value: 0.5 });
  });

  it('reads a func', () => {
    expect(readRigValue({ funcs: { NB: true } }, 'NB')).toEqual({ kind: 'func', value: true });
  });

  it('reads a parm', () => {
    expect(readRigValue({ parms: { BACKLIGHT: 0.75 } }, 'BACKLIGHT')).toEqual({
      kind: 'parm',
      value: 0.75,
    });
  });

  it('returns null for a missing name', () => {
    expect(readRigValue({ levels: { AF: 0.5 } }, 'RF')).toBeNull();
  });

  it('returns null for a null payload', () => {
    expect(readRigValue(null, 'AF')).toBeNull();
    expect(readRigValue(undefined, 'AF')).toBeNull();
  });
});

describe('mergeRigValues', () => {
  it('merges all three buckets, later wins', () => {
    const a: RigValues = { levels: { AF: 0.2, RF: 0.3 }, funcs: { NB: false } };
    const b: RigValues = { levels: { AF: 0.9 }, funcs: { COMP: true }, parms: { ANN: 1 } };
    expect(mergeRigValues(a, b)).toEqual({
      levels: { AF: 0.9, RF: 0.3 },
      funcs: { NB: false, COMP: true },
      parms: { ANN: 1 },
    });
  });

  it('handles null inputs', () => {
    expect(mergeRigValues(null, null)).toEqual({ levels: {}, funcs: {}, parms: {} });
    expect(mergeRigValues(null, { levels: { AF: 1 } })).toEqual({
      levels: { AF: 1 },
      funcs: {},
      parms: {},
    });
  });
});

describe('buildControls', () => {
  it('merges the capability list with live values', () => {
    const infos = [
      info({ name: 'AF', type: 'float', min: 0, max: 1, step: 0.01 }),
      info({ name: 'NB', kind: 'func', type: 'bool', min: null, max: null, step: null }),
    ];
    const values: RigValues = { levels: { AF: 0.5 }, funcs: { NB: true } };

    const controls = buildControls(infos, values);
    expect(controls).toEqual([
      { name: 'AF', kind: 'level', range: { float: true, min: 0, max: 1, step: 0.01 }, settable: true, value: 0.5 },
      { name: 'NB', kind: 'func', range: null, settable: true, value: true },
    ]);
  });

  it('preserves the daemon order (levels, funcs, parms)', () => {
    const infos = [
      info({ name: 'AF' }),
      info({ name: 'NB', kind: 'func', type: 'bool' }),
      info({ name: 'BACKLIGHT', kind: 'parm', type: 'float', min: 0, max: 1, step: 0.01 }),
    ];
    expect(buildControls(infos, null).map((c) => c.name)).toEqual(['AF', 'NB', 'BACKLIGHT']);
  });

  it('marks read-only controls (set=false) as not settable', () => {
    const infos = [info({ name: 'STRENGTH', type: 'int', set: false, min: -54, max: 60, step: 1 })];
    const [control] = buildControls(infos, { levels: { STRENGTH: 12 } });
    expect(control.settable).toBe(false);
    expect(control.value).toBe(12);
  });

  it('uses null value and null range when the rig reports no range', () => {
    const infos = [info({ name: 'AF', type: 'float' })];
    const [control] = buildControls(infos, null);
    expect(control.value).toBeNull();
    expect(control.range).toBeNull();
  });

  it('treats step 0 as "any" and falls back to a sane granularity', () => {
    const infos = [info({ name: 'AF', type: 'float', min: 0, max: 1, step: 0 })];
    const [control] = buildControls(infos, null);
    expect(control.range?.step).toBe(0.01);

    const intInfos = [info({ name: 'AGC', type: 'int', min: 0, max: 5, step: 0 })];
    const [intControl] = buildControls(intInfos, null);
    expect(intControl.range?.step).toBe(1);
  });
});

describe('formatRigNumber', () => {
  it('formats floats with trimmed trailing zeros', () => {
    const range = { float: true, min: 0, max: 1, step: 0.01 };
    expect(formatRigNumber(0.5, range)).toBe('0.5');
    expect(formatRigNumber(0.75, range)).toBe('0.75');
    expect(formatRigNumber(1, range)).toBe('1');
  });

  it('rounds integers', () => {
    const range = { float: false, min: 0, max: 30, step: 10 };
    expect(formatRigNumber(12.6, range)).toBe('13');
  });

  it('returns an em dash for non-numeric values', () => {
    expect(formatRigNumber(null, null)).toBe('—');
    expect(formatRigNumber(true, null)).toBe('—');
    expect(formatRigNumber(Number.NaN, null)).toBe('—');
  });
});
