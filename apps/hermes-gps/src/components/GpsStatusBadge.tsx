'use client';

import { useTranslations } from 'next-intl';
import type { GpsFixQuality } from '@hermes/api';

export interface GpsStatusBadgeProps {
  /** GPS fix quality from useGpsCoords (null = no fix). */
  fix: GpsFixQuality | null;
  /** Whether position data is stale (>60s without update) */
  isStale: boolean;
  /** Whether GPS position logging is enabled (Gps.settings.logging). */
  logging?: boolean | null;
}

/**
 * Renders GPS-derived status as compact badges: fix quality, whether position
 * logging is on/off, and a stale-data indicator. All indicators use accessible
 * labels.
 *
 * Fix quality: No Fix = red, 2D = yellow, 3D = green.
 *
 * @example
 * <GpsStatusBadge fix={fix} isStale={stale} logging={position?.settings?.logging} />
 */
export default function GpsStatusBadge({ fix, isStale, logging }: GpsStatusBadgeProps) {
  const t = useTranslations('gps');

  const quality = fix ?? 'none';
  const style = getFixStyle(quality);
  const label = getFixLabel(quality);

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs" role="status" aria-label={t('gpsStatus')}>
      {/* Fix quality badge */}
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${style.bg}`}
      >
        <span
          className={`inline-block h-2 w-2 rounded-full ${style.dot}`}
          aria-hidden="true"
        />
        {t(label)}
      </span>

      {/* Logging badge */}
      {logging != null && (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
            logging
              ? 'bg-success-soft text-success'
              : 'bg-elevated text-muted-foreground'
          }`}
          role="status"
        >
          {t(logging ? 'loggingOn' : 'loggingOff')}
        </span>
      )}

      {/* Stale indicator */}
      {isStale && (
        <span
          className="rounded-full bg-brand-soft px-2 py-0.5 text-primary"
          role="status"
        >
          {t('staleData')}
        </span>
      )}
    </div>
  );
}

interface FixStyle {
  bg: string;
  dot: string;
}

function getFixStyle(quality: GpsFixQuality): FixStyle {
  if (quality === 'none') {
    return {
      bg: 'bg-error-soft text-error',
      dot: 'bg-error',
    };
  }
  if (quality === '2d') {
    return {
      bg: 'bg-warning-soft text-warning',
      dot: 'bg-warning',
    };
  }
  return {
    bg: 'bg-success-soft text-success',
    dot: 'bg-success',
  };
}

function getFixLabel(quality: GpsFixQuality): string {
  if (quality === 'none') return 'fixNoFix';
  if (quality === '2d') return 'fix2D';
  return 'fix3D';
}