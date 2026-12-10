'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { GpsFixQuality } from '@hermes/api';
import LocationMapPreview from './LocationMapPreview';

export interface LocationMapCardProps {
  latitude: number;
  longitude: number;
  fix: GpsFixQuality;
  at: string | null;
  href: string;
  className?: string;
}

const FIX_STYLE: Record<GpsFixQuality, string> = {
  '3d': 'border-success/30 bg-success-soft text-success',
  '2d': 'border-warning/30 bg-warning-soft text-warning',
  none: 'border-error/30 bg-error-soft text-error',
};

function formatFixTime(value: string | null, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return null;
  }
}

/**
 * LocationMapCard — a small, static preview of the station's current position.
 *
 * Rendered only when the station reports coordinates. The map is decorative
 * (no interaction); the card exposes the fix quality, timestamp, coordinates
 * and a link to the full GPS app.
 */
export default function LocationMapCard({
  latitude,
  longitude,
  fix,
  at,
  href,
  className = '',
}: LocationMapCardProps) {
  const t = useTranslations('location');
  const locale = useLocale();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initial = setTimeout(tick, 0);
    const interval = setInterval(tick, 30_000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, []);

  const fixLabel =
    fix === '3d' ? t('fix3d') : fix === '2d' ? t('fix2d') : t('noFix');
  const updated = formatFixTime(at, locale);
  const stale =
    now != null && at != null && now - new Date(at).getTime() > 90_000;

  return (
    <section
      aria-label={t('title')}
      className={`flex flex-col overflow-hidden rounded-xl border bg-card ${
        stale ? 'border-warning/50' : 'border-border'
      } ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <h2 className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {t('title')}
          </h2>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${FIX_STYLE[fix]}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
          {fixLabel}
        </span>
      </div>

      <div className="relative min-h-40 flex-1 bg-elevated">
        <LocationMapPreview latitude={latitude} longitude={longitude} />
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-1 right-1 rounded bg-card/85 px-1.5 py-0.5 text-[9px] text-muted-foreground hover:text-foreground"
        >
          © OpenStreetMap
        </a>
      </div>

      <div className="flex flex-col gap-0.5 border-t border-border px-4 py-2">
        <span className="truncate font-mono text-[11px] text-muted-foreground">
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`truncate text-[10px] ${
              stale ? 'font-medium text-warning' : 'text-muted-foreground'
            }`}
          >
            {stale
              ? `${t('stale')}${updated ? ` · ${t('updated', { time: updated })}` : ''}`
              : updated
                ? t('updated', { time: updated })
                : null}
          </span>
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary transition-colors hover:underline"
          >
            {t('open')}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
