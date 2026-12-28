'use client';

import { useTranslations } from 'next-intl';
import { Volume2 } from 'lucide-react';

interface BrowserVolumeProps {
  /** Playback volume in 0–1. */
  volume: number;
  disabled?: boolean;
  onChange: (volume: number) => void;
}

/**
 * BrowserVolume — the client-side playback gain for the WebRTC `<audio>`
 * element. Independent of the rig's AF (station speaker) and RF (receive gain)
 * levels: this slider only affects what this device's browser plays.
 */
export default function BrowserVolume({ volume, disabled = false, onChange }: BrowserVolumeProps) {
  const t = useTranslations('radio');
  const percent = Math.round(volume * 100);

  return (
    <div className="flex min-w-44 flex-1 flex-col justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2">
      <label htmlFor="browser-volume" className="flex items-center gap-1.5 text-sm font-bold">
        <Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        {t('browserVolume')}
      </label>
      <div className="flex items-center gap-2">
        <input
          id="browser-volume"
          className="min-h-10 min-w-0 flex-1 accent-primary"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          disabled={disabled}
          onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
          aria-label={t('browserVolume')}
        />
        <output htmlFor="browser-volume" className="w-10 shrink-0 text-right font-mono text-sm tabular-nums">
          {percent}%
        </output>
      </div>
    </div>
  );
}
