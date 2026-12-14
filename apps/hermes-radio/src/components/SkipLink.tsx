'use client';

import { useTranslations } from 'next-intl';

/**
 * SkipLink — the "skip to content" link, visually hidden until it takes
 * focus, that lets keyboard and screen-reader users jump past the app chrome
 * to the page's `<main id="main">`.
 */
export default function SkipLink() {
  const t = useTranslations('common');
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
    >
      {t('skipToContent')}
    </a>
  );
}
