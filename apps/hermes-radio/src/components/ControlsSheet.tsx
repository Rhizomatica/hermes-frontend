'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { Surface } from '@hermes/ui';
import { formatRigNumber, type RigControl } from '@/lib/rigControls';
import FuncControl from './controls/FuncControl';
import LevelControl from './controls/LevelControl';
import ParmControl from './controls/ParmControl';

export interface ControlsSheetProps {
  controls: RigControl[];
  disabled?: boolean;
  onSet: (name: string, value: number | boolean) => void;
  onCommit: (name: string) => void;
}

const GROUPS: Array<{ kind: RigControl['kind']; label: 'rigLevels' | 'rigFuncs' | 'rigParms' }> = [
  { kind: 'level', label: 'rigLevels' },
  { kind: 'func', label: 'rigFuncs' },
  { kind: 'parm', label: 'rigParms' },
];

/**
 * ControlsSheet — the rig's controls grouped by kind, built from the live
 * `rig.controls`-less discovery in `useRigControls`. Core controls show first;
 * the rest sit behind a "More controls" toggle. Read-only controls render as
 * values, and absent controls are absent.
 *
 * @example
 * <ControlsSheet controls={controls} onSet={set} onCommit={commit} />
 */
export default function ControlsSheet({ controls, disabled = false, onSet, onCommit }: ControlsSheetProps) {
  const t = useTranslations('radio');
  const [showAll, setShowAll] = useState(false);

  const visible = controls.filter((c) => c.core || showAll);
  const hasMore = controls.some((c) => !c.core);

  function renderWidget(control: RigControl) {
    if (!control.settable) {
      return (
        <span className="font-mono text-sm tabular-nums text-muted-foreground">
          {control.kind === 'func'
            ? control.value === true
              ? t('rigOn')
              : t('rigOff')
            : formatRigNumber(control.value, control.range)}
        </span>
      );
    }
    switch (control.kind) {
      case 'func':
        return (
          <FuncControl
            control={control}
            disabled={disabled}
            onSet={(value) => onSet(control.name, value)}
          />
        );
      case 'parm':
        return (
          <ParmControl
            control={control}
            disabled={disabled}
            onSet={(value) => onSet(control.name, value)}
            onCommit={() => onCommit(control.name)}
          />
        );
      default:
        return (
          <LevelControl
            control={control}
            disabled={disabled}
            onSet={(value) => onSet(control.name, value)}
            onCommit={() => onCommit(control.name)}
          />
        );
    }
  }

  return (
    <div className="space-y-3">
      {GROUPS.map(({ kind, label }) => {
        const inGroup = visible.filter((c) => c.kind === kind);
        if (inGroup.length === 0) return null;
        return (
          <Surface key={kind} aria-label={t(label)}>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              {t(label)}
            </div>
            <ul role="list" className="space-y-2">
              {inGroup.map((control) => (
                <li
                  key={control.name}
                  className="flex min-h-[44px] items-center justify-between gap-3"
                >
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {control.name}
                  </span>
                  {renderWidget(control)}
                </li>
              ))}
            </ul>
          </Surface>
        );
      })}

      {hasMore && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-primary"
          style={{ minHeight: '44px' }}
          aria-expanded={showAll}
        >
          {showAll ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
          {showAll ? t('rigLess') : t('rigMore')}
        </button>
      )}
    </div>
  );
}
