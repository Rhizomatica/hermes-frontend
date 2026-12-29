'use client';

import { useTranslations } from 'next-intl';

/**
 * SkipLink — the "skip to content" link that lets keyboard and screen-reader
 * users jump past the app chrome to the page's `<main id="main">`.
 *
 * It rests just above the viewport and slides down when it receives keyboard
 * focus, then slides back up as focus moves on, so sighted mouse users never
 * see it.
 */
export default function SkipLink() {
  const t = useTranslations('common');
  return (
    <a
      href="#main"
      className="fixed left-1/2 top-0 z-50 -translate-x-1/2 -translate-y-[120%] rounded-b-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/20 transition-transform duration-200 ease-out hover:bg-primary-hover focus:translate-y-0"
    >
      {t('skipToContent')}
    </a>
  );
}
