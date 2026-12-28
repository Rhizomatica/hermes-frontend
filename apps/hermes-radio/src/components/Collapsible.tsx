'use client';

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface CollapsibleProps {
  /** Accessible name for the section. */
  label: string;
  /** Leading icon, styled by the caller (e.g. `h-5 w-5 text-primary`). */
  icon: ReactNode;
  /** Header title. */
  title: ReactNode;
  /** Optional right-aligned mono summary (e.g. state or power %). */
  summary?: ReactNode;
  /** Whether the body is visible. */
  open: boolean;
  /** Toggle callback for the header. */
  onToggle: () => void;
  /** Optional id for the body wrapper (e.g. for CSS scoping). */
  bodyId?: string;
  children: ReactNode;
}

/**
 * Collapsible — a card whose header toggles a `border-top`-separated body.
 * Shared by ALE and rig controls on the radio operating page.
 */
export default function Collapsible({
  label,
  icon,
  title,
  summary,
  open,
  onToggle,
  bodyId,
  children,
}: CollapsibleProps) {
  return (
    <section aria-label={label} className="rounded-xl border border-border bg-card px-4">
      <button
        type="button"
        className="flex min-h-12 w-full items-center gap-2 text-sm"
        aria-expanded={open}
        onClick={onToggle}
      >
        {icon}
        <strong>{title}</strong>
        {summary != null && <span className="ml-auto text-right font-mono text-xs">{summary}</span>}
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 shrink-0 ${summary == null ? 'ml-auto' : ''} ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div id={bodyId} className="space-y-3 border-t border-border py-3 text-sm">
          {children}
        </div>
      )}
    </section>
  );
}
