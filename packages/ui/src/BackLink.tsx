import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

interface BackLinkProps {
  href: string;
  /** Localized label, also used as the accessible name. */
  label: string;
  className?: string;
}

/**
 * BackLink — the one back-navigation pattern: orange, touch-sized, with a
 * chevron. Works inside an `AppHeader` or as an overlay on immersive pages.
 */
export default function BackLink({ href, label, className = '' }: BackLinkProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`inline-flex min-h-touch shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-orange-800 hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-500/10 ${className}`.trim()}
    >
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  );
}
