'use client';

import { Minus, Plus } from 'lucide-react';
import { formatRigNumber, type RigControl } from '@/lib/rigControls';

export interface LevelControlProps {
  control: RigControl;
  label?: string;
  disabled?: boolean;
  onSet: (value: number) => void;
  /** Flush a pending value (slider release / stepper press). */
  onCommit: () => void;
}

/** Clamp a value into the control's advertised range. */
function clampToRange(value: number, range: RigControl['range']): number {
  if (range && range.min != null && value < range.min) return range.min;
  if (range && range.max != null && value > range.max) return range.max;
  return value;
}

/**
 * LevelControl — a continuous float as a slider, an integer as a stepper, or a
 * fixed-choice selector when the control reports `choices`. The slider only
 * flushes `rig.set` on release (`onCommit`); a stepper or selector commits
 * immediately on each press. Stepper buttons are disabled at the advertised
 * limits so a press cannot send an out-of-range value.
 *
 * @example
 * <LevelControl control={control} onSet={(v) => onSet(name, v)} onCommit={() => onCommit(name)} />
 */
export default function LevelControl({ control, label = control.name, disabled = false, onSet, onCommit }: LevelControlProps) {
  const value = typeof control.value === 'number' ? control.value : null;
  const range = control.range;
  const interactive = !disabled && control.settable;

  if (control.choices && control.choices.length > 0) {
    return (
      <select
        value={value ?? ''}
        disabled={!interactive}
        onChange={(event) => {
          onSet(Number(event.target.value));
          onCommit();
        }}
        aria-label={label}
        className="h-9 w-full min-w-0 rounded-lg border border-border bg-card px-2 text-sm text-foreground disabled:opacity-40"
      >
        {value === null && <option value="">—</option>}
        {control.choices.map((choice) => (
          <option key={choice} value={choice}>
            {formatRigNumber(choice, range)}
          </option>
        ))}
      </select>
    );
  }

  if (range?.float) {
    return (
      <div className="flex min-w-32 flex-1 items-center gap-2">
        <input
          type="range"
          min={range.min}
          max={range.max}
          step={range.step}
          value={value ?? range.min}
          disabled={!interactive}
          onChange={(event) => onSet(Number(event.target.value))}
          onPointerUp={onCommit}
          onKeyUp={onCommit}
          aria-label={label}
          className="min-w-0 flex-1 accent-primary disabled:opacity-40"
        />
        <span className="w-12 shrink-0 text-right font-mono text-sm tabular-nums text-muted-foreground">
          {formatRigNumber(value, range)}
        </span>
      </div>
    );
  }

  const step = range?.step ?? 1;
  const atMin = value !== null && range?.min != null && value <= range.min;
  const atMax = value !== null && range?.max != null && value >= range.max;
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={`${label} −`}
        disabled={!interactive || atMin}
        onClick={() => {
          onSet(clampToRange((value ?? 0) - step, range));
          onCommit();
        }}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-elevated disabled:opacity-40"
        style={{ minHeight: '36px', minWidth: '36px' }}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="w-14 shrink-0 text-center font-mono text-sm tabular-nums">
        {formatRigNumber(value, range)}
      </span>
      <button
        type="button"
        aria-label={`${label} +`}
        disabled={!interactive || atMax}
        onClick={() => {
          onSet(clampToRange((value ?? 0) + step, range));
          onCommit();
        }}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-elevated disabled:opacity-40"
        style={{ minHeight: '36px', minWidth: '36px' }}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
