import { config as loadEnv } from 'dotenv';
import path from 'path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Load monorepo root .env/.env.local as base (cwd is the app dir under turbo/npm).
// dotenv defaults to override:false, so app-level env still wins.
loadEnv({ path: path.resolve(process.cwd(), '../../.env') });
loadEnv({ path: path.resolve(process.cwd(), '../../.env.local') });

const withNextIntl = createNextIntlPlugin();

// Build the connect-src list for the CSP. The WebSocket is same-origin (`/ws`
// proxied by nginx), so `'self'` covers it in production. Dev keeps the
// localhost origins for `next dev` and the ws-proxy.
function connectSrc(): string {
  return ["'self'", 'ws://localhost:*', 'wss://localhost:*', 'http://localhost:*'].join(' ');
}

const nextConfig: NextConfig = {
  output: 'standalone',
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? '',
  transpilePackages: [
    '@hermes/api',
    '@hermes/ale',
    '@hermes/shared-auth',
    '@hermes/ui',
    '@hermes/tailwind-config',
  ],
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.GIT_COMMIT_HASH ?? 'dev',
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; " +
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
              "worker-src 'self' blob:; " +
              "style-src 'self' 'unsafe-inline'; " +
              "img-src 'self' data: blob:; " +
              "media-src 'self' blob:; " +
              `connect-src ${connectSrc()}; ` +
              "font-src 'self'; " +
              "manifest-src 'self'; " +
              "form-action 'self'; " +
              "frame-ancestors 'none';",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
