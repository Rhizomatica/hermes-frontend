'use client';

import { Minus, Plus } from 'lucide-react';
import { clampToRange, formatRigNumber, type RigControl } from '@/lib/rigControls';

export interface ParmControlProps {
  control: RigControl;
  disabled?: boolean;
  onSet: (value: number) => void;
  /** Flush a pending value. */
  onCommit: () => void;
}

/**
 * ParmControl — a numeric stepper for a rig-wide parameter (BACKLIGHT, ANN,
 * TIME, …). Steps by the control's `range.step` and commits each press.
 *
 * @example
 * <ParmControl control={control} onSet={(v) => onSet(name, v)} onCommit={() => onCommit(name)} />
 */
export default function ParmControl({ control, disabled = false, onSet, onCommit }: ParmControlProps) {
  const value = typeof control.value === 'number' ? control.value : null;
  const range = control.range;
  const step = range?.step ?? 1;
  const interactive = !disabled && control.settable;
  const atMin = value !== null && range?.min != null && value <= range.min;
  const atMax = value !== null && range?.max != null && value >= range.max;

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={`${control.name} −`}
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
      <span className="w-16 shrink-0 text-center font-mono text-sm tabular-nums">
        {formatRigNumber(value, range)}
      </span>
      <button
        type="button"
        aria-label={`${control.name} +`}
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
