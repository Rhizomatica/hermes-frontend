import { test, expect } from '@playwright/test';

/**
 * hermes-shell — canonical sBitx layout checks (800×480).
 *
 * The dashboard is the primary navigation surface. Every app tile must be
 * reachable without scrolling on the target device.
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

test.describe('800×480 dashboard layout', () => {
  test.use({ viewport: { width: 800, height: 480 } });

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ADMIN_USER) }),
    );
    await page.route('**/api/system', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          uucp_name: 'pu2uit-3',
          callsign: 'PU2UIT',
          domain: 'hermes.radio',
          versions: { backend: '1.0.0' },
          uptime_s: 3600,
        }),
      }),
    );
  });

  test('shows the app grid and every visible tile above the fold', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByTestId('app-grid')).toBeVisible();
    await expect(page.getByRole('link', { name: /HERMES GPS/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /HERMES Users/ })).toBeVisible();

    const cards = page.getByTestId('app-card');
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(2);

    for (let index = 0; index < count; index += 1) {
      const box = await cards.nth(index).boundingBox();
      expect(box, `app card ${index} should have a layout box`).not.toBeNull();
      expect(box!.y, `app card ${index} should start in the viewport`).toBeGreaterThanOrEqual(0);
      expect(
        box!.y + box!.height,
        `app card ${index} should end above the 480 px fold`,
      ).toBeLessThanOrEqual(480);
    }

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(800);
  });
});
