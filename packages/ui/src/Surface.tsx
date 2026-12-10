import type { HTMLAttributes, ReactNode } from 'react';

interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div';
  children: ReactNode;
}

const BASE =
  'rounded-2xl border border-gray-200/70 bg-white/70 p-4 shadow-sm dark:border-gray-800 dark:bg-gray-800/60';

/**
 * Surface — the shared card/panel shell. Pass extra padding or layout classes
 * through `className` (e.g. `p-5`, `space-y-4`).
 */
export default function Surface({ as: Component = 'section', className = '', children, ...rest }: SurfaceProps) {
  const Tag = Component as 'section';
  return (
    <Tag className={`${BASE} ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}
