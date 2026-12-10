import { test, expect } from '@playwright/test';

/**
 * hermes-gps — canonical sBitx layout checks (800×480 landscape).
 *
 * The map is primary, but the side panel must fit without hiding the GPS
 * controls (refresh, recenter, share, trips, files, trail).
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

test.describe('800×480 GPS layout', () => {
  test.use({ viewport: { width: 800, height: 480 } });

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ADMIN_USER) }),
    );
    await page.route('**/api/gps', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          fix: '3d',
          latitude: -23.45,
          longitude: -46.78,
          altitude_m: 800,
          at: new Date().toISOString(),
          settings: { logging: true },
        }),
      }),
    );
    await page.route('**/api/gps/history', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) }),
    );
    await page.route('**/api/gps/stations', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) }),
    );
  });

  test('fits the side panel and all controls above the fold', async ({ page }) => {
    await page.goto('/');

    const panel = page.getByTestId('gps-side-panel');
    await expect(panel).toBeVisible();

    const controls = [
      page.getByRole('button', { name: /refresh position/i }),
      page.getByRole('button', { name: /re-center map/i }),
      page.getByRole('button', { name: /share location/i }),
      page.getByRole('button', { name: /open trips/i }),
      page.getByRole('button', { name: /open gps files/i }),
      page.getByRole('button', { name: /breadcrumb trail/i }),
    ];

    for (const control of controls) {
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(480);
    }

    const panelSize = await panel.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
    }));
    expect(panelSize.scrollHeight).toBeLessThanOrEqual(panelSize.clientHeight + 1);
  });
});
