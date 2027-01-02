import { test, expect } from '@playwright/test';
import { installFakeStation } from './fake-station';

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

  test('keeps both plots in view in RX, TX and protection states', async ({ page }) => {
    await page.addInitScript(installFakeStation, { state: { power: 3 } });
    await page.goto('/');
    const plots = page.locator('.radio-spectra canvas');
    const ptt = page.getByRole('button', { name: /^PTT ·/i });
    const check = async () => {
      await expect(plots).toHaveCount(2);
      for (const plot of await plots.all()) {
        await expect(plot).toBeInViewport({ ratio: 0.99 });
        expect((await plot.boundingBox())!.height).toBeGreaterThanOrEqual(60);
      }
      await expect(ptt).toBeInViewport({ ratio: 1 });
    };

    await expect(page.getByText('3%', { exact: true }).first()).toBeVisible();
    await check();
    await page.evaluate(() => {
      // @ts-expect-error — test-only global bridge
      window.__fakeStation.setState({ tx: true, power_alert: true, meter_alert: true });
    });
    await expect(page.getByText(/TX active · Power limit exceeded/)).toBeInViewport();
    await check();
    await page.evaluate(() => {
      // @ts-expect-error — test-only global bridge
      window.__fakeStation.setState({ tx: false, protection: true, power_alert: false, meter_alert: false });
    });
    await expect(page.getByRole('button', { name: 'Reset protection' })).toBeInViewport();
    await check();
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
