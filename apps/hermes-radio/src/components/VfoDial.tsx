'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Mode } from '@hermes/api';
import { Surface } from '@hermes/ui';
import { parseFrequencyInput, splitFrequency } from '@/lib/radioFormat';

const STEP_CHOICES = [10, 100, 1_000, 5_000, 9_000, 10_000] as const;

function stepLabel(hz: number): string {
  if (hz >= 1_000) return `${hz / 1_000}k`;
  return `${hz}`;
}

interface VfoDialProps {
  frequency: number | null;
  mode: Mode | null;
  stepHz: number;
  disabled?: boolean;
  onStep: (deltaHz: number) => void;
  onSet: (hz: number) => void;
  onStepChange: (hz: number) => void;
}

/**
 * VfoDial — the frequency control: a hierarchical readout (MHz prominent, Hz
 * muted) with the current mode beside it, large step buttons, a step-size
 * selector and a direct-entry field.
 */
export default function VfoDial({
  frequency,
  mode,
  stepHz,
  disabled = false,
  onStep,
  onSet,
  onStepChange,
}: VfoDialProps) {
  const t = useTranslations('radio');
  const [entry, setEntry] = useState('');
  const [entryError, setEntryError] = useState(false);
  const parts = splitFrequency(frequency);

  function submit(event: FormEvent) {
    event.preventDefault();
    const hz = parseFrequencyInput(entry);
    if (hz == null) {
      setEntryError(true);
      return;
    }
    setEntryError(false);
    setEntry('');
    onSet(hz);
  }

  return (
    <Surface aria-label={t('frequency')}>
      <div className="flex items-center justify-between gap-3">
        <div
          tabIndex={0}
          role="group"
          aria-label={t('frequency')}
          className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              onStep(stepHz);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              onStep(-stepHz);
            } else if (event.key === 'PageUp') {
              event.preventDefault();
              onStep(stepHz * 10);
            } else if (event.key === 'PageDown') {
              event.preventDefault();
              onStep(-stepHz * 10);
            }
          }}
        >
          <div className="flex items-baseline gap-1.5" aria-live="polite">
            <span className="font-mono text-4xl font-black tabular-nums text-foreground">
              {parts?.main ?? '—'}
            </span>
            <span className="font-mono text-xl font-semibold tabular-nums text-muted-foreground">
              {parts ? `.${parts.fine}` : ''}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('mhz')}
            </span>
          </div>
          {mode && (
            <span className="mt-1 inline-block rounded-md bg-elevated px-2 py-0.5 font-mono text-xs font-bold text-foreground">
              {mode}
            </span>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-1.5">
          <button
            type="button"
            onClick={() => onStep(stepHz)}
            disabled={disabled || frequency == null}
            aria-label={t('stepUp')}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-elevated disabled:opacity-40"
            style={{ minHeight: '48px', minWidth: '48px' }}
          >
            <ChevronUp className="h-6 w-6" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onStep(-stepHz)}
            disabled={disabled || frequency == null}
            aria-label={t('stepDown')}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-elevated disabled:opacity-40"
            style={{ minHeight: '48px', minWidth: '48px' }}
          >
            <ChevronDown className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-6 gap-1.5" role="group" aria-label={t('step')}>
        {STEP_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => onStepChange(choice)}
            disabled={disabled}
            aria-pressed={stepHz === choice}
            className={`rounded-lg px-1 py-1.5 text-center text-sm font-semibold ${
              stepHz === choice
                ? 'bg-primary text-primary-foreground'
                : 'bg-elevated text-muted-foreground hover:bg-border'
            }`}
            style={{ minHeight: '40px' }}
          >
            {stepLabel(choice)}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-3 grid grid-cols-6 gap-1.5">
        <input
          value={entry}
          onChange={(event) => {
            setEntry(event.target.value);
            setEntryError(false);
          }}
          disabled={disabled}
          inputMode="decimal"
          placeholder={t('frequencyPlaceholder')}
          aria-label={t('directEntry')}
          aria-invalid={entryError}
          className="col-span-5 rounded-lg border border-input bg-elevated px-3 py-2.5 font-mono text-base text-foreground outline-none focus:ring-2 focus:ring-ring disabled:opacity-40"
          style={{ minHeight: '48px' }}
        />
        <button
          type="submit"
          disabled={disabled}
          className="col-span-1 whitespace-nowrap rounded-lg bg-primary px-1 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-40"
          style={{ minHeight: '48px' }}
        >
          {t('go')}
        </button>
      </form>
      <p className={`mt-1 text-xs ${entryError ? 'text-error' : 'text-muted-foreground'}`}>
        {entryError ? t('frequencyInvalid') : t('frequencyHint')}
      </p>
    </Surface>
  );
}
