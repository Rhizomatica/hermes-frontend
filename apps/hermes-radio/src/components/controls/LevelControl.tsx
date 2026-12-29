'use client';

import { Minus, Plus } from 'lucide-react';
import { formatRigNumber, type RigControl } from '@/lib/rigControls';

export interface LevelControlProps {
  control: RigControl;
  label?: string;
  disabled?: boolean;
  onSet: (value: number) => void;
  /** Flush a pending value (slider release). */
  onCommit: () => void;
}

/**
 * LevelControl — a continuous float as a slider, or an integer as a stepper.
 * The slider only flushes `rig.set` on release (`onCommit`); a stepper commits
 * immediately on each press.
 *
 * @example
 * <LevelControl control={control} onSet={(v) => onSet(name, v)} onCommit={() => onCommit(name)} />
 */
export default function LevelControl({ control, label = control.name, disabled = false, onSet, onCommit }: LevelControlProps) {
  const value = typeof control.value === 'number' ? control.value : null;
  const range = control.range;
  const interactive = !disabled && control.settable && value !== null;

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
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={`${label} −`}
        disabled={!interactive || (range !== null && value - step < range.min)}
        onClick={() => {
          onSet((value ?? 0) - step);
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
        disabled={!interactive || (range !== null && value + step > range.max)}
        onClick={() => {
          onSet((value ?? 0) + step);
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
