'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Surface } from '@hermes/ui';
import { formatFrequency, parseFrequencyInput } from '@/lib/radioFormat';

const STEP_CHOICES = [10, 100, 1_000, 5_000, 9_000, 10_000] as const;

function stepLabel(hz: number): string {
  if (hz >= 1_000) return `${hz / 1_000}k`;
  return `${hz}`;
}

interface VfoDialProps {
  frequency: number | null;
  stepHz: number;
  disabled?: boolean;
  onStep: (deltaHz: number) => void;
  onSet: (hz: number) => void;
  onStepChange: (hz: number) => void;
}

/**
 * VfoDial — frequency readout, step buttons, direct entry and keyboard tuning.
 * The value is optimistic while `radio.set` lands (handled by `useTune`).
 */
export default function VfoDial({
  frequency,
  stepHz,
  disabled = false,
  onStep,
  onSet,
  onStepChange,
}: VfoDialProps) {
  const t = useTranslations('radio');
  const [entry, setEntry] = useState('');
  const [entryError, setEntryError] = useState(false);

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
      <div className="flex items-start justify-between gap-3">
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
          <div
            className="font-mono text-4xl font-black tabular-nums text-foreground"
            aria-live="polite"
          >
            {formatFrequency(frequency)}
          </div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t('mhz')}
          </div>
        </div>

        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => onStep(-stepHz)}
            disabled={disabled || frequency == null}
            aria-label={t('stepDown')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-foreground hover:bg-elevated disabled:opacity-40"
            style={{ minHeight: '44px', minWidth: '44px' }}
          >
            <ChevronDown className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onStep(stepHz)}
            disabled={disabled || frequency == null}
            aria-label={t('stepUp')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-foreground hover:bg-elevated disabled:opacity-40"
            style={{ minHeight: '44px', minWidth: '44px' }}
          >
            <ChevronUp className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label={t('step')}>
        {STEP_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => onStepChange(choice)}
            disabled={disabled}
            aria-pressed={stepHz === choice}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              stepHz === choice
                ? 'bg-primary text-primary-foreground'
                : 'bg-elevated text-muted-foreground hover:bg-border'
            }`}
            style={{ minHeight: '32px' }}
          >
            {stepLabel(choice)}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-3 flex gap-2">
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
          className="min-w-0 flex-1 rounded-lg border border-input bg-elevated px-3 py-2 font-mono text-sm text-foreground outline-none focus:ring-2 focus:ring-ring disabled:opacity-40"
          style={{ minHeight: '44px' }}
        />
        <button
          type="submit"
          disabled={disabled}
          className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-40"
          style={{ minHeight: '44px' }}
        >
          {t('go')}
        </button>
      </form>
      <p className="mt-1 text-xs text-muted-foreground">
        {entryError ? t('frequencyInvalid') : t('frequencyHint')}
      </p>
    </Surface>
  );
}
