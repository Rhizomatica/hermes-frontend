'use client';

import type { RadioProfile } from '@hermes/api';
import { useTranslations } from 'next-intl';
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
    <section aria-label={t('profile')} className="rounded-2xl border border-gray-200/70 bg-white/70 p-4 dark:border-gray-700 dark:bg-gray-800/60">
      <label className="block text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
        {t('profile')}
        <select
          value={activeProfile ?? ''}
          onChange={(event) => onSelect(Number(event.target.value))}
          disabled={disabled || profiles.length === 0}
          className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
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
    </section>
  );
}
