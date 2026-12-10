import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { AuthProvider, LocaleProvider, WebSocketProvider, isLocale, type Locale } from '@hermes/shared-auth';
import { ThemeProvider, ServiceWorkerRegistrator, ThemeScript } from '@hermes/ui';
import IntlProvider from '@/components/IntlProvider';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'HERMES GPS',
  description: 'HERMES — GPS Viewer',
  manifest: '/manifest.json',
};

/**
 * Root layout for hermes-gps.
 *
 * Provider hierarchy (ADR-006 §3.1):
 *   NextIntlClientProvider → AuthProvider → ThemeProvider →
 *   LocaleProvider → WebSocketProvider → children
 */
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Resolve the theme server-side from the shared cookie so the `dark` class
  // is present on the initial HTML (removes the client-side flash-prevention
  // <script>, which React 19 flags during hydration).
  const theme = (await cookies()).get('hermes-theme')?.value;
  const storedLocale = (await cookies()).get('hermes-locale')?.value;
  const locale: Locale = isLocale(storedLocale) ? storedLocale : 'en';

  return (
    <html
      lang={locale}
      className={theme === 'dark' ? 'dark' : undefined}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeScript />
        {/* hermes-gps has no public/sw.js yet; registering would 404. */}
        <ServiceWorkerRegistrator
          basePath={process.env.NEXT_PUBLIC_BASE_PATH ?? ''}
          enabled={false}
        />
        {/* LocaleProvider wraps IntlProvider so locale changes re-render the message bundle */}
        <LocaleProvider initialLocale={locale}>
          <IntlProvider>
            <AuthProvider>
              <ThemeProvider>
                <WebSocketProvider>
                  {children}
                </WebSocketProvider>
              </ThemeProvider>
            </AuthProvider>
          </IntlProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}