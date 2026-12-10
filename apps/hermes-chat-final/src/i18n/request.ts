import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';
import { DEFAULT_TIME_ZONE, isLocale, type Locale } from '@hermes/shared-auth';

export default getRequestConfig(async () => {
  // Resolve the locale server-side from the shared host-scoped cookie so the
  // initial HTML matches the user's persisted language across sub-apps.
  const stored = (await cookies()).get('hermes-locale')?.value;
  const locale: Locale = isLocale(stored) ? stored : 'en';

  // hermes-chat-final is not translated to Spanish yet; fall back to English
  // so the shared language switcher doesn't request a missing bundle.
  const messageLocale: Locale = locale === 'es' ? 'en' : locale;

  return {
    locale,
    // Deterministic global default to avoid server/client markup mismatches.
    timeZone: DEFAULT_TIME_ZONE,
    messages: (await import(`../../messages/${messageLocale}.json`)).default,
  };
});