import { describe, expect, it } from 'vitest';
import type { RigControlInfo, RigValues } from '@hermes/api';
import {
  applyRigValues,
  controlsFromCapabilities,
  formatRigNumber,
  mergeRigValues,
  readableNames,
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

describe('controlsFromCapabilities', () => {
  it('maps a capability to a control with a null value', () => {
    const [control] = controlsFromCapabilities([
      info({ name: 'AF', kind: 'level', type: 'float', min: 0, max: 1, step: 0.01 }),
    ]);
    expect(control).toEqual({
      name: 'AF',
      kind: 'level',
      range: { float: true, min: 0, max: 1, step: 0.01 },
      settable: true,
      value: null,
    });
  });

  it('gives a function no range and carries its settability', () => {
    const [control] = controlsFromCapabilities([
      info({ name: 'NB', kind: 'func', type: 'bool', min: null, max: null, step: null, set: false }),
    ]);
    expect(control.range).toBeNull();
    expect(control.settable).toBe(false);
  });

  it('marks an integer level as a stepper', () => {
    const [control] = controlsFromCapabilities([
      info({ name: 'PREAMP', kind: 'level', type: 'int', min: 0, max: 20, step: 10 }),
    ]);
    expect(control.range).toEqual({ float: false, min: 0, max: 20, step: 10 });
  });

  it('normalises a zero step: floats to hundredths, integers to one', () => {
    const [floatControl] = controlsFromCapabilities([
      info({ name: 'AF', kind: 'level', type: 'float', min: 0, max: 1, step: 0 }),
    ]);
    expect(floatControl.range?.step).toBe(0.01);

    const [intControl] = controlsFromCapabilities([
      info({ name: 'RIT', kind: 'level', type: 'int', min: -999, max: 999, step: 0 }),
    ]);
    expect(intControl.range?.step).toBe(1);
  });

  it('gives a level without a range a null range', () => {
    const [control] = controlsFromCapabilities([info({ name: 'AF', type: 'float', min: null, max: null })]);
    expect(control.range).toBeNull();
  });

  it('preserves the daemon order', () => {
    const names = controlsFromCapabilities([
      info({ name: 'AF', kind: 'level' }),
      info({ name: 'NR', kind: 'func', type: 'bool' }),
      info({ name: 'ANN', kind: 'parm' }),
    ]).map((c) => c.name);
    expect(names).toEqual(['AF', 'NR', 'ANN']);
  });
});

describe('readableNames', () => {
  it('keeps only readable controls, in order', () => {
    const infos = [
      info({ name: 'AF', get: true }),
      info({ name: 'TUNER', kind: 'func', type: 'bool', get: false }),
      info({ name: 'RF', get: true }),
    ];
    expect(readableNames(infos)).toEqual(['AF', 'RF']);
  });
});

describe('applyRigValues', () => {
  it('fills in values by name and keeps others null', () => {
    const controls = controlsFromCapabilities([
      info({ name: 'AF', kind: 'level', type: 'float', min: 0, max: 1, step: 0.01 }),
      info({ name: 'NR', kind: 'func', type: 'bool' }),
    ]);
    const applied = applyRigValues(controls, { levels: { AF: 0.6 } });
    expect(applied.find((c) => c.name === 'AF')?.value).toBe(0.6);
    expect(applied.find((c) => c.name === 'NR')?.value).toBeNull();
  });

  it('returns a copy when values are null', () => {
    const controls = controlsFromCapabilities([info({ name: 'AF' })]);
    const applied = applyRigValues(controls, null);
    expect(applied).toEqual(controls);
    expect(applied).not.toBe(controls);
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

it('omits ambiguous controls from reads and writes and keeps sparse AGC read-only', () => {
  const infos = [
    info({ name: 'NB' }),
    info({ name: 'NB', kind: 'func', type: 'bool' }),
    info({ name: 'AGC', type: 'int', min: 0, max: 5, step: 1 }),
  ];
  expect(readableNames(infos)).toEqual(['AGC']);
  expect(controlsFromCapabilities(infos)).toMatchObject([{ name: 'AGC', settable: false }]);
});
