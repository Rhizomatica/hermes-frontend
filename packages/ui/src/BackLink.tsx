import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

interface BackLinkProps {
  href: string;
  /** Localized label, also used as the accessible name. */
  label: string;
  className?: string;
}

/**
 * BackLink — the one back-navigation pattern: primary orange, touch-sized,
 * with a chevron. Works inside an `AppHeader` or as an overlay on immersive
 * pages. The hover tint is the shared brand-soft token, identical in both
 * themes.
 */
export default function BackLink({ href, label, className = '' }: BackLinkProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`inline-flex min-h-touch shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary transition-colors hover:bg-brand-soft ${className}`.trim()}
    >
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  );
}
