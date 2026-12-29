'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

/** Preview a change locally. Only an explicit Set writes the displayed profile. */
export default function DriveControl({ power, disabled, onSet }: {
  power: number;
  disabled: boolean;
  onSet: (value: number) => Promise<void>;
}) {
  const t = useTranslations('radio');
  const [draft, setDraft] = useState(power);
  const [saving, setSaving] = useState(false);
  return (
    <form className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 w-full min-w-44" aria-label={t('drive')} onReset={() => setDraft(power)}
      onSubmit={async event => {
        event.preventDefault();
        if (saving || disabled || draft === power) return;
        setSaving(true);
        try { await onSet(draft); } finally { setSaving(false); }
      }}>
      <label htmlFor="radio-drive" className="text-sm font-bold">{t('drive')}</label>
      <input id="radio-drive" className="min-h-10 min-w-24 flex-1 accent-primary" type="range"
        min={0} max={100} step={1} value={draft} disabled={disabled || saving}
        onChange={event => setDraft(event.currentTarget.valueAsNumber)} />
      <output htmlFor="radio-drive" className="font-mono font-bold">{draft}%</output>
      <button className="min-h-10 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-40"
        disabled={disabled || saving || draft === power}>{t('go')}</button>
    </form>
  );
}
