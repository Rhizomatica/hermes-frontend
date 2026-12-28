'use client';

import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { Surface } from '@hermes/ui';
import { usePanelPreference } from '@/hooks/usePanelPreference';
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

interface ControlGroupProps {
  label: 'rigLevels' | 'rigFuncs' | 'rigParms';
  controls: RigControl[];
  disabled: boolean;
  onSet: (name: string, value: number | boolean) => void;
  onCommit: (name: string) => void;
}

/** A single kind group: a labelled card listing its controls. */
function ControlGroup({ label, controls, disabled, onSet, onCommit }: ControlGroupProps) {
  const t = useTranslations('radio');

  function displayName(name: string) {
    if (name === 'AF') return t('rigAF');
    if (name === 'RF') return t('rigRF');
    return name;
  }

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
            label={displayName(control.name)}
            control={control}
            disabled={disabled}
            onSet={(value) => onSet(control.name, value)}
            onCommit={() => onCommit(control.name)}
          />
        );
    }
  }

  return (
    <Surface aria-label={t(label)}>
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        {t(label)}
      </div>
      <ul role="list" className="space-y-2">
        {controls.map((control) => (
          <li key={control.name} className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="text-sm font-semibold text-foreground">{displayName(control.name)}</span>
            {renderWidget(control)}
          </li>
        ))}
      </ul>
    </Surface>
  );
}

/**
 * ControlsSheet — the rig's controls grouped by kind, built from the live
 * `rig.controls`-less discovery in `useRigControls`. Levels and functions sit
 * side by side; parameters follow full-width. Core controls show first; the
 * rest sit behind a "More controls" toggle. Read-only controls render as
 * values, and absent controls are absent.
 *
 * @example
 * <ControlsSheet controls={controls} onSet={set} onCommit={commit} />
 */
export default function ControlsSheet({ controls, disabled = false, onSet, onCommit }: ControlsSheetProps) {
  const t = useTranslations('radio');
  const [showAll, toggleAll] = usePanelPreference('moreControls');

  const visible = controls.filter((c) => c.core || showAll);
  const hasMore = controls.some((c) => !c.core);

  const levels = visible.filter((c) => c.kind === 'level');
  const funcs = visible.filter((c) => c.kind === 'func');
  const parms = visible.filter((c) => c.kind === 'parm');

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {levels.length > 0 && (
          <ControlGroup label="rigLevels" controls={levels} disabled={disabled} onSet={onSet} onCommit={onCommit} />
        )}
        {funcs.length > 0 && (
          <ControlGroup label="rigFuncs" controls={funcs} disabled={disabled} onSet={onSet} onCommit={onCommit} />
        )}
      </div>

      {parms.length > 0 && (
        <ControlGroup label="rigParms" controls={parms} disabled={disabled} onSet={onSet} onCommit={onCommit} />
      )}

      {hasMore && (
        <button
          type="button"
          onClick={toggleAll}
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
