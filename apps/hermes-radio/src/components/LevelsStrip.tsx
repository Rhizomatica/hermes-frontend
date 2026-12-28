'use client';

import { useTranslations } from 'next-intl';
import type { RigControl } from '@/lib/rigControls';
import DriveControl from './DriveControl';
import LevelControl from './controls/LevelControl';
import BrowserVolume from './BrowserVolume';

export interface LevelsStripProps {
  /** TX drive / power (%) from the radio state; hidden when unknown. */
  power: number | null;
  /** Station volume (rig `AF`) level, when the rig reports it. */
  af: RigControl | undefined;
  /** Receive gain (rig `RF`) level, when the rig reports it. */
  rf: RigControl | undefined;
  /** Browser playback volume (0–1), client-side only. */
  browserVolume: number;
  onSetPower: (value: number) => Promise<void>;
  /** Optimistic level change (rig.set, coalesced). */
  onSetLevel: (name: string, value: number) => void;
  /** Flush a pending level on slider release. */
  onCommitLevel: (name: string) => void;
  onSetBrowserVolume: (volume: number) => void;
  disabled?: boolean;
}

/**
 * LevelsStrip — the always-visible row of the four separated levels: TX power
 * (%), station volume (AF), receive gain (RF) and browser volume. This is the
 * operator's primary glance-and-adjust surface; it stays fixed on the page
 * (outside the scrollable tools sidebar).
 */
export default function LevelsStrip({
  power,
  af,
  rf,
  browserVolume,
  onSetPower,
  onSetLevel,
  onCommitLevel,
  onSetBrowserVolume,
  disabled = false,
}: LevelsStripProps) {
  const t = useTranslations('radio');

  return (
    <section aria-label={t('rigLevels')} className="radio-levels flex flex-wrap gap-2">
      {power != null && (
        <DriveControl power={power} disabled={disabled} onSet={onSetPower} />
      )}
      {af && (
        <div className="flex min-w-44 flex-1 flex-col justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2">
          <span className="text-sm font-bold">{t('rigAF')}</span>
          <LevelControl
            control={af}
            disabled={disabled}
            onSet={(value) => onSetLevel('AF', value)}
            onCommit={() => onCommitLevel('AF')}
          />
        </div>
      )}
      {rf && (
        <div className="flex min-w-44 flex-1 flex-col justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2">
          <span className="text-sm font-bold">{t('rigRF')}</span>
          <LevelControl
            control={rf}
            disabled={disabled}
            onSet={(value) => onSetLevel('RF', value)}
            onCommit={() => onCommitLevel('RF')}
          />
        </div>
      )}
      <BrowserVolume volume={browserVolume} disabled={disabled} onChange={onSetBrowserVolume} />
    </section>
  );
}
