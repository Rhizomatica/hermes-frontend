import type { HTMLAttributes, ReactNode } from 'react';

interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div';
  children: ReactNode;
}

const BASE =
  'rounded-xl border border-border bg-card p-4';

/**
 * Surface — the shared card/panel shell. Pass extra padding or layout classes
 * through `className` (e.g. `p-5`, `space-y-4`).
 *
 * Deliberately flat: a thin border instead of a shadow, in both themes.
 */
export default function Surface({ as: Component = 'section', className = '', children, ...rest }: SurfaceProps) {
  const Tag = Component as 'section';
  return (
    <Tag className={`${BASE} ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}
