import { test, expect } from '@playwright/test';

/**
 * hermes-radio — canonical sBitx layout checks (800×480).
 *
 * PTT is the safety-critical action. It must stay visible in the thumb zone
 * even when tuning controls or connection banners need more space.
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

test.describe('800×480 radio layout', () => {
  test.use({ viewport: { width: 800, height: 480 } });

  test.beforeEach(async ({ page }) => {
    // Seed the audio-mode preference so the operating page (not /connect) loads.
    await page.addInitScript(() => {
      window.localStorage.setItem('hermes.radio.audioMode', 'browser');
    });
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ADMIN_USER) }),
    );
    await page.route('**/api/radio/health', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) }),
    );
    await page.route('**/api/radio/profiles', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }),
    );
    await page.route('**/api/radio/settings', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ step_hz: 1000 }),
      }),
    );
  });

  test('keeps PTT visible without scrolling', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'HERMES Radio' })).toBeVisible();

    const ptt = page.getByRole('button', { name: /hold to talk|tap to talk|stop tx/i });
    await expect(ptt).toBeVisible();

    const box = await ptt.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height, 'PTT must end above the 480 px fold').toBeLessThanOrEqual(480);

    const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(scrollHeight).toBeLessThanOrEqual(480);
  });
});
