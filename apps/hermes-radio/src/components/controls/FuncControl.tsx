'use client';

import { useTranslations } from 'next-intl';
import type { RigControl } from '@/lib/rigControls';

export interface FuncControlProps {
  control: RigControl;
  disabled?: boolean;
  onSet: (value: boolean) => void;
}

/**
 * FuncControl — an on/off switch for a rig function (NB, COMP, VOX, …).
 *
 * @example
 * <FuncControl control={control} onSet={(v) => onSet(control.name, v)} />
 */
export default function FuncControl({ control, disabled = false, onSet }: FuncControlProps) {
  const t = useTranslations('radio');
  const on = control.value === true;
  const interactive = !disabled && control.settable;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={control.name}
      disabled={!interactive}
      onClick={() => onSet(!on)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        on ? 'bg-primary' : 'bg-border'
      } ${interactive ? '' : 'opacity-40'}`}
      style={{ minHeight: '24px', minWidth: '44px' }}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-5 w-5 transform rounded-full bg-background shadow transition-transform ${
          on ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
      <span className="sr-only">{on ? t('rigOn') : t('rigOff')}</span>
    </button>
  );
}
