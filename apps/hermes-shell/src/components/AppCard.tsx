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
      className="group relative overflow-hidden rounded-2xl border border-gray-200/70 bg-white/70 p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-orange-300/70 hover:bg-white/90 hover:shadow-lg hover:shadow-orange-500/10 dark:border-gray-800 dark:bg-gray-800/60 dark:hover:border-orange-500/30 dark:hover:bg-gray-800/80"
    >
      <div className="pointer-events-none absolute right-0 top-0 h-28 w-28 translate-x-10 -translate-y-10 rounded-full bg-orange-100/70 blur-2xl transition-all group-hover:bg-orange-200/70 dark:bg-orange-500/10" />
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500/10 to-orange-500/20 text-orange-600 ring-1 ring-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
        {icon}
      </span>
      <h2 className="mt-4 text-xl font-bold text-gray-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{description}</p>
      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-orange-600 dark:text-orange-400">
        {actionLabel}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
