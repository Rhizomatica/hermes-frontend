import type { ReactNode } from 'react';

/** One width scale for every page. */
export type PageWidth = 'immersive' | 'wide' | 'content' | 'form' | 'auth';
export type PagePaddingY = 'none' | 'sm' | 'md' | 'lg';

const WIDTH_CLASS: Record<PageWidth, string> = {
  immersive: '',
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
 * @example
 * <PageContainer width="content">…</PageContainer>
 * <PageContainer width="immersive" paddingY="none" paddingX={false}>…</PageContainer>
 */
export default function PageContainer({
  width = 'content',
  paddingY = 'md',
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
