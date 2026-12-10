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
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/70 bg-white/70 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-orange-300/70 hover:bg-white/90 hover:shadow-lg hover:shadow-orange-500/10 dark:border-gray-800 dark:bg-gray-800/60 dark:hover:border-orange-700/30 dark:hover:bg-gray-800/80"
    >
      <div className="pointer-events-none absolute right-0 top-0 h-24 w-24 translate-x-8 -translate-y-8 rounded-full bg-orange-100/70 blur-2xl transition-all group-hover:bg-orange-200/70 dark:bg-orange-500/10" />
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-700/10 to-orange-500/20 text-orange-800 ring-1 ring-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
        {icon}
      </span>
      <h2 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
      <p className="mt-1 line-clamp-2 text-sm leading-snug text-gray-600 dark:text-gray-400">{description}</p>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold text-orange-800 dark:text-orange-400">
        {actionLabel}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
