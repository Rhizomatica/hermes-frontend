'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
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

// Keep each digit anchored to its decimal place when tuning carries into
// the next group. A wheel notch changes that place, including the 1 Hz digit.
function digits(text: string, unitHz: number) {
  return Array.from(text, (digit, index) => {
    const hz = unitHz * 10 ** (text.length - index - 1);
    return (
      <span key={hz} data-tune-hz={hz} title={hz >= 1_000_000 ? `${hz / 1_000_000} MHz` : hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`}
        className="rounded-sm hover:bg-primary hover:text-primary-foreground">
        {digit}
      </span>
    );
  });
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
  const [mhz, khz] = parts?.main.split('.') ?? [];

  const canTune = !disabled && frequency != null;
  const dial = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const node = dial.current;
    if (!node || !canTune) return;
    function wheel(event: WheelEvent) {
      if (!event.deltaY || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const digit = event.target instanceof HTMLElement ? event.target.dataset.tuneHz : undefined;
      const increment = digit ? Number(digit) : stepHz;
      onStep(event.deltaY < 0 ? increment : -increment);
    }
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [canTune, onStep, stepHz]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const hz = parseFrequencyInput(entry);
    if (hz == null) {
      setEntryError(true);
      return;
    }
    setEntryError(false);
    setEntry('');
    setEditing(false);
    onSet(hz);
  }

  return (
    <Surface className="radio-vfo" aria-label={t('frequency')}>
      <div ref={dial} className="flex items-center justify-between gap-3">
        <button type="button" className="min-w-0 select-none text-left" disabled={disabled} title={t('wheel')}
          aria-label={t('directEntry')} aria-expanded={editing} onClick={() => setEditing(!editing)}>
          <span className="flex flex-wrap items-baseline gap-1" aria-live="polite">
            <span className="whitespace-nowrap font-mono text-2xl font-black tabular-nums text-foreground sm:text-4xl">
              {parts ? <>
                <span className="inline-block min-w-[2ch] text-right">{digits(mhz, 1_000_000)}</span>
                .{digits(khz, 1000)}
                <span className="text-xl font-semibold text-muted-foreground sm:text-2xl">.{digits(parts.fine, 1)}</span>
              </> : '—'}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('mhz')}
            </span>
          </span>
          {mode && (
            <span className="mt-1 inline-block rounded-md bg-elevated px-2 py-0.5 font-mono text-xs font-bold text-foreground">
              {mode}
            </span>
          )}
          <span className="radio-wheel-hint ml-2 hidden text-xs text-muted-foreground sm:inline">{t('wheel')}</span>
        </button>

        <div className="flex shrink-0 gap-1.5">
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

      {editing && <>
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
      </>}
    </Surface>
  );
}
