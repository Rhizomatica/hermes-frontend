import { defineConfig, devices } from '@playwright/test';

/**
 * hermes-gps canonical-layout checks.
 *
 * Runs against a production build on port 3000 so CI can reuse the same
 * standalone startup as the other apps. The spec mocks auth and GPS
 * responses, so no station backend is required. The exploratory
 * `gps.spec.ts` keeps using `playwright.config.ts` on port 4001.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/layout.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
