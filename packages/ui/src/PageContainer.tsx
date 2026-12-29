import type { ReactNode } from 'react';

/** One width scale for every page. */
export type PageWidth = 'immersive' | 'app' | 'wide' | 'content' | 'form' | 'auth';
export type PagePaddingY = 'none' | 'sm' | 'md' | 'lg';

const WIDTH_CLASS: Record<PageWidth, string> = {
  immersive: '',
  app: 'max-w-app',
  wide: 'max-w-5xl',
  content: 'max-w-3xl',
  form: 'max-w-2xl',
  auth: 'max-w-sm',
};

const PADDING_Y_CLASS: Record<PagePaddingY, string> = {
  none: '',
  sm: 'py-3',
  md: 'py-6',
  lg: 'py-8',
};

interface PageContainerProps {
  width?: PageWidth;
  paddingY?: PagePaddingY;
  /** Set to false for full-bleed content (lists, split views). */
  paddingX?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * PageContainer — the single source of page width and horizontal padding.
 *
 * Defaults to `app` (the standard full-interface width, 1480px). Narrow
 * content pages (profile, users, radio setup) pass `width="wide"`; GPS passes
 * `width="immersive"` for a full-bleed map.
 *
 * @example
 * <PageContainer width="content">…</PageContainer>
 * <PageContainer width="immersive" paddingY="none" paddingX={false}>…</PageContainer>
 */
export default function PageContainer({
  width = 'app',
  paddingY = 'lg',
  paddingX = true,
  className = '',
  children,
}: PageContainerProps) {
  return (
    <div
      className={`mx-auto w-full ${WIDTH_CLASS[width]} ${PADDING_Y_CLASS[paddingY]} ${
        paddingX ? 'px-4' : ''
      } ${className}`.trim()}
    >
      {children}
    </div>
  );
}
