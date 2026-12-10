'use client';

import { MODES, isDigitalMode, type Mode } from '@hermes/api';
import { useTranslations } from 'next-intl';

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
    <section aria-label={t('mode')} className="rounded-2xl border border-gray-200/70 bg-white/70 p-4 dark:border-gray-700 dark:bg-gray-800/60">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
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
                  ? 'bg-orange-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
              }`}
              style={{ minHeight: '36px' }}
            >
              {candidate}
            </button>
          );
        })}
      </div>
    </section>
  );
}
