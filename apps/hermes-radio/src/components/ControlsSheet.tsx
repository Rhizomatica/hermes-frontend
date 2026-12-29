'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { SlidersHorizontal } from 'lucide-react';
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

/** A small, uppercase section heading above a control group. */
function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </div>
  );
}

/**
 * ControlsSheet — the rig's controls organised by input type, built from the
 * `rig.controls` capability list. Levels (sliders/steppers) and parameters get
 * a spacious two-column grid of cards; functions (switches) a compact grid.
 * Read-only controls render as values, and absent controls are absent.
 *
 * @example
 * <ControlsSheet controls={controls} onSet={set} onCommit={commit} />
 */
export default function ControlsSheet({ controls, disabled = false, onSet, onCommit }: ControlsSheetProps) {
  const t = useTranslations('radio');

  const levels = controls.filter((c) => c.kind === 'level');
  const funcs = controls.filter((c) => c.kind === 'func');
  const parms = controls.filter((c) => c.kind === 'parm');

  function nameOf(name: string) {
    if (name === 'AF') return t('rigAF');
    if (name === 'RF') return t('rigRF');
    return name;
  }

  function valueOf(control: RigControl) {
    if (control.value === null) return '—';
    if (control.kind === 'func') return control.value === true ? t('rigOn') : t('rigOff');
    return formatRigNumber(control.value, control.range);
  }

  return (
    <div className="space-y-6">
      {levels.length > 0 && (
        <section aria-label={t('rigLevels')}>
          <SectionLabel>{t('rigLevels')}</SectionLabel>
          <div className="grid gap-3 sm:grid-cols-2">
            {levels.map((control) => (
              <div key={control.name} className="rounded-xl border border-border bg-card p-4">
                <span className="mb-3 block text-sm font-semibold text-foreground">{nameOf(control.name)}</span>
                {control.settable && control.value !== null ? (
                  <LevelControl
                    control={control}
                    disabled={disabled}
                    onSet={(value) => onSet(control.name, value)}
                    onCommit={() => onCommit(control.name)}
                  />
                ) : (
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">{valueOf(control)}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {funcs.length > 0 && (
        <section aria-label={t('rigFuncs')}>
          <SectionLabel>{t('rigFuncs')}</SectionLabel>
          <ul role="list" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {funcs.map((control) => (
              <li
                key={control.name}
                className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2"
              >
                <span className="text-sm font-semibold text-foreground">{nameOf(control.name)}</span>
                {control.settable && control.value !== null ? (
                  <FuncControl control={control} disabled={disabled} onSet={(value) => onSet(control.name, value)} />
                ) : (
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">{valueOf(control)}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {parms.length > 0 && (
        <section aria-label={t('rigParms')}>
          <SectionLabel>{t('rigParms')}</SectionLabel>
          <div className="grid gap-3 sm:grid-cols-2">
            {parms.map((control) => (
              <div key={control.name} className="rounded-xl border border-border bg-card p-4">
                <span className="mb-3 block text-sm font-semibold text-foreground">{nameOf(control.name)}</span>
                {control.settable && control.value !== null ? (
                  <ParmControl
                    control={control}
                    disabled={disabled}
                    onSet={(value) => onSet(control.name, value)}
                    onCommit={() => onCommit(control.name)}
                  />
                ) : (
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">{valueOf(control)}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
