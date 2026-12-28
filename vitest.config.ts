import { configDefaults, defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  esbuild: {
    // Match Next.js' automatic JSX runtime so `'use client'` components and
    // test files can use JSX without importing React.
    jsx: 'automatic',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: [],
    // Playwright E2E specs live under each app's e2e/ directory and are run by
    // Playwright's own runner, so exclude them from Vitest's test discovery.
    exclude: [...configDefaults.exclude, '**/e2e/**'],
  },
  resolve: {
    alias: {
      // `@/*` is app-specific: each app's tsconfig maps it to its own `src/`,
      // so a single global `@/` alias cannot point at more than one app. Map the
      // specific `@/*` imports exercised by unit tests to their real locations.
      '@/lib/gpsCache': resolve(__dirname, 'apps/hermes-gps/src/lib/gpsCache'),
      '@/components/AppCard': resolve(__dirname, 'apps/hermes-shell/src/components/AppCard'),
      '@/components/StationStatusCard': resolve(__dirname, 'apps/hermes-shell/src/components/StationStatusCard'),
      '@/components/SystemPowerCard': resolve(__dirname, 'apps/hermes-shell/src/components/SystemPowerCard'),
      '@/components/LocationMapCard': resolve(__dirname, 'apps/hermes-shell/src/components/LocationMapCard'),
      '@/hooks/useGpsPosition': resolve(__dirname, 'apps/hermes-shell/src/hooks/useGpsPosition'),
      '@/components/users': resolve(__dirname, 'apps/hermes-shell/src/components/users'),
      '@/hooks/useRadioStatus': resolve(__dirname, 'apps/hermes-shell/src/hooks/useRadioStatus'),
      '@/hooks/useStationInfo': resolve(__dirname, 'apps/hermes-shell/src/hooks/useStationInfo'),
      '@/hooks/useUsers': resolve(__dirname, 'apps/hermes-shell/src/hooks/useUsers'),
      '@/hooks/useProfile': resolve(__dirname, 'apps/hermes-shell/src/hooks/useProfile'),
      '@/lib/problem': resolve(__dirname, 'apps/hermes-shell/src/lib/problem'),
      '@/lib/userId': resolve(__dirname, 'apps/hermes-shell/src/lib/userId'),
      '@/lib/userOptions': resolve(__dirname, 'apps/hermes-shell/src/lib/userOptions'),
      '@/lib/rigControls': resolve(__dirname, 'apps/hermes-radio/src/lib/rigControls'),
      '@/lib/spectrum': resolve(__dirname, 'apps/hermes-radio/src/lib/spectrum'),
      '@/lib/radioFormat': resolve(__dirname, 'apps/hermes-radio/src/lib/radioFormat'),
      '@/hooks/usePanelPreference': resolve(__dirname, 'apps/hermes-radio/src/hooks/usePanelPreference'),
      // Shared workspace-package aliases.
      '@hermes/api': resolve(__dirname, 'packages/api/src'),
      '@hermes/ale': resolve(__dirname, 'packages/ale/src'),
      '@hermes/shared-auth': resolve(__dirname, 'packages/shared-auth/src'),
      '@hermes/ui': resolve(__dirname, 'packages/ui/src'),
      '@hermes/tailwind-config': resolve(__dirname, 'packages/tailwind-config'),
      '@hermes/utils': resolve(__dirname, 'packages/utils/src'),
    },
  },
});