import { describe, expect, it } from 'vitest';
import type { RigValues } from '@hermes/api';
import {
  buildControls,
  formatRigNumber,
  mergeRigValues,
  readRigValue,
  seedFor,
  seedNames,
  RIG_CONTROL_SEED,
} from './rigControls';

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

describe('seedFor / seedNames', () => {
  it('finds a seed by name', () => {
    expect(seedFor('AF')?.kind).toBe('level');
    expect(seedFor('DOES_NOT_EXIST')).toBeUndefined();
  });

  it('returns names in seed order', () => {
    expect(seedNames()).toEqual(RIG_CONTROL_SEED.map((entry) => entry.name));
  });
});

describe('buildControls', () => {
  it('only includes controls present in values', () => {
    const values: RigValues = { levels: { AF: 0.5 }, funcs: { NB: true } };
    const controls = buildControls(values);
    expect(controls.map((c) => c.name).sort()).toEqual(['AF', 'NB']);
  });

  it('uses the discovered kind, not the seed hint', () => {
    // NB is seeded as a func but reported under levels here; the real bucket wins.
    const values: RigValues = { levels: { NB: 0.7 } };
    const [control] = buildControls(values);
    expect(control.kind).toBe('level');
  });

  it('orders core controls first', () => {
    const values: RigValues = {
      levels: { AF: 0.5, MICGAIN: 0.3 },
      funcs: { NB: true },
    };
    const controls = buildControls(values);
    expect(controls[0].name).toBe('AF');
    expect(controls[0].core).toBe(true);
    expect(controls.some((c) => c.name === 'MICGAIN' && !c.core)).toBe(true);
  });

  it('marks read-only controls as not settable', () => {
    const values: RigValues = { levels: { STRENGTH: 12 } };
    const [control] = buildControls(values);
    expect(control.settable).toBe(false);
  });

  it('returns an empty list for null values', () => {
    expect(buildControls(null)).toEqual([]);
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
