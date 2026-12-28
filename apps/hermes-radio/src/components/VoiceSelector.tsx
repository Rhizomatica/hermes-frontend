'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { RadioState } from '@hermes/api';

interface VoiceSelectorProps {
  state: RadioState;
  disabled: boolean;
  onSelect: (digital: boolean) => void;
}

export default function VoiceSelector({ state, disabled, onSelect }: VoiceSelectorProps) {
  const t = useTranslations('radio');
  const [codec, setCodec] = useState<string | null>(null);
  const dstar = state.mode === 'DSTAR';
  const digital = dstar || !!state.digital_voice;
  const ssb = state.mode === 'USB' || state.mode === 'LSB';

  useEffect(() => {
    if (digital || !ssb) return;
    const controller = new AbortController();
    void fetch('/api/radio/voice-codec', { signal: controller.signal, cache: 'no-store' })
      .then(async response => response.ok ? (await response.json()).codec : null)
      .then(value => { if (!controller.signal.aborted) setCodec(value); })
      .catch(() => { if (!controller.signal.aborted) setCodec(null); });
    return () => controller.abort();
  }, [digital, ssb]);

  // D-STAR lives in the mode field. Switching it off restores the prior mode.
  if (!digital && (!ssb || state.digital_voice == null)) return null;
  const activeCodec = dstar ? 'DSTAR' : digital ? 'RADEV2' : codec;
  return (
    <label className="inline-flex items-center gap-1.5">
      {t('voice')}
      <select
        aria-label={t('voice')}
        className="min-h-9 rounded-lg border border-border bg-card px-2 font-semibold text-foreground"
        disabled={disabled || state.tx}
        value={digital ? 'digital' : 'analog'}
        onChange={event => onSelect(event.target.value === 'digital')}
      >
        <option value="analog">{ssb ? 'SSB' : t('analogVoice')}</option>
        <option value="digital">{activeCodec === 'DSTAR' ? 'D-STAR' :
          activeCodec === 'RADEV2' ? 'RADEv2' : t('digitalVoice')}</option>
      </select>
    </label>
  );
}
