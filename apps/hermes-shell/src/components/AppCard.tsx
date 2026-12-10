import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

interface AppCardProps {
  /** Destination of the card. Cross-app callers pass a runtime-derived URL. */
  href: string;
  title: string;
  description: string;
  /** Icon element shown in the rounded badge (e.g. a lucide icon). */
  icon: ReactNode;
  /** Label of the call-to-action at the bottom of the card. */
  actionLabel: string;
}

/**
 * AppCard — one entry in the shell's app-selector grid.
 *
 * @example
 * <AppCard
 *   href={gpsUrl}
 *   title={t('gpsViewer')}
 *   description={t('gpsDescription')}
 *   icon={<MapPin className="h-7 w-7" />}
 *   actionLabel={t('open')}
 * />
 */
export default function AppCard({ href, title, description, icon, actionLabel }: AppCardProps) {
  return (
    <Link
      href={href}
      data-testid="app-card"
      className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-elevated/40"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-elevated text-foreground">
        {icon}
      </span>
      <h2 className="mt-3 text-lg font-bold text-foreground">{title}</h2>
      <p className="mt-1 line-clamp-2 text-sm leading-snug text-muted-foreground">{description}</p>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold text-primary">
        {actionLabel}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
