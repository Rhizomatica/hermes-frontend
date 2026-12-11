'use client';

import type { RadioProfile } from '@hermes/api';
import { useTranslations } from 'next-intl';
import { Layers } from 'lucide-react';
import { Surface } from '@hermes/ui';
import { formatFrequency } from '@/lib/radioFormat';

interface ProfilePickerProps {
  profiles: RadioProfile[];
  activeProfile: number | null;
  disabled?: boolean;
  onSelect: (profile: number) => void;
}

/**
 * ProfilePicker — active profile from `radio.state`, list from REST.
 * Selecting another profile sends `radio.select_profile`.
 */
export default function ProfilePicker({
  profiles,
  activeProfile,
  disabled = false,
  onSelect,
}: ProfilePickerProps) {
  const t = useTranslations('radio');

  return (
    <Surface aria-label={t('profile')}>
      <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          {t('profile')}
        </span>
        <select
          value={activeProfile ?? ''}
          onChange={(event) => onSelect(Number(event.target.value))}
          disabled={disabled || profiles.length === 0}
          className="mt-2 w-full rounded-xl border border-input bg-elevated px-3 py-2 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-ring disabled:opacity-40"
          style={{ minHeight: '44px' }}
        >
          {profiles.length === 0 && <option value="">{t('noProfiles')}</option>}
          {profiles.map((profile) => (
            <option key={profile.profile} value={profile.profile}>
              {t('profileOption', {
                index: profile.profile,
                frequency: formatFrequency(profile.frequency_hz),
                mode: profile.mode,
              })}
            </option>
          ))}
        </select>
      </label>
    </Surface>
  );
}
