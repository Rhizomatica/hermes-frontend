import { test, expect, type Page } from '@playwright/test';
import { installFakeStation } from './fake-station';

/**
 * hermes-radio — audio setup (/connect) flow.
 *
 * Guards the two audio-mode regressions: the first-run "Start operating" must
 * commit the (default) browser choice instead of bouncing back to /connect, and
 * headset mode must still expose a "Setup" button to reopen audio config.
 */

const ADMIN_USER = {
  id: 1,
  username: 'operator',
  display_name: 'Station Operator',
  avatar: null,
  role: 'admin',
  locale: 'en',
  phone: null,
  location: null,
  disabled: false,
  lxmf_address: null,
  last_login_at: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

async function routes(page: Page) {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ADMIN_USER) }),
  );
  await page.route('**/api/radio/profiles', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }),
  );
  await page.route('**/api/radio/settings', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ default_profile: 0, step_hz: 1000 }),
    }),
  );
}

test.describe('audio setup', () => {
  test('first run commits the default choice and reaches the operating page', async ({ page }) => {
    // No audio mode stored → the operating page routes to /connect.
    await page.addInitScript(installFakeStation, {});
    await routes(page);

    await page.goto('/');
    await expect(page).toHaveURL(/\/connect/);
    await expect(page.getByRole('button', { name: /browser audio/i })).toBeVisible();

    await page.getByRole('button', { name: /start operating/i }).click();

    await expect(page).toHaveURL(/\/(?:connect)?$/);
    await expect(page.getByRole('heading', { name: 'HERMES Radio' })).toBeVisible();
    // Not bounced back to /connect.
    await expect(page.getByRole('button', { name: /start operating/i })).toHaveCount(0);
  });

  test('headset mode exposes a Setup button to change audio', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('hermes.radio.audioMode', 'headset');
    });
    await page.addInitScript(installFakeStation, {});
    await routes(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'HERMES Radio' })).toBeVisible();

    // Headset mode shows the control-only hint plus a way to change the setup.
    await expect(page.getByText(/station's own headset/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Setup' })).toBeVisible();
  });
});
