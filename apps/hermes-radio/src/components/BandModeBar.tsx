'use client';

import { MODES, isDigitalMode } from '@hermes/api/radio';
import type { Mode } from '@hermes/api';
import { useTranslations } from 'next-intl';
import { Radio } from 'lucide-react';
import { Surface } from '@hermes/ui';

interface BandModeBarProps {
  mode: Mode | null;
  disabled?: boolean;
  onSelect: (mode: Mode) => void;
}

/**
 * BandModeBar — the daemon's mode list. Digital-only modes are shown but
 * disabled in v1 (voice-only scope).
 */
export default function BandModeBar({ mode, disabled = false, onSelect }: BandModeBarProps) {
  const t = useTranslations('radio');

  return (
    <Surface aria-label={t('mode')}>
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Radio className="h-3.5 w-3.5" aria-hidden="true" />
        {t('mode')}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {MODES.map((candidate) => {
          const digital = isDigitalMode(candidate);
          const active = mode === candidate;
          return (
            <button
              key={candidate}
              type="button"
              onClick={() => onSelect(candidate)}
              disabled={disabled || digital}
              aria-pressed={active}
              title={digital ? t('digitalReadOnly') : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-elevated text-muted-foreground hover:bg-border disabled:opacity-40'
              }`}
              style={{ minHeight: '36px' }}
            >
              {candidate}
            </button>
          );
        })}
      </div>
    </Surface>
  );
}
