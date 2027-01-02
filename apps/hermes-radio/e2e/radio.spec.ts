import { test, expect, type Page } from '@playwright/test';
import { installFakeStation, type FakeStationOptions } from './fake-station';

/**
 * hermes-radio — operating flows against a fake `hermes.v1` station.
 *
 * Covers the control loop that does not need a real radio: connect + state,
 * role `readonly`, tuning, mode, profile, PTT success/failure, and rig-control
 * discovery/set. No test keys a real transmitter — the fake station just
 * records the commands the app sends.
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

const PROFILES = [
  { profile: 0, frequency_hz: 7_100_000, mode: 'USB' },
  { profile: 1, frequency_hz: 14_100_000, mode: 'LSB' },
];

async function setup(page: Page, options: FakeStationOptions = {}, audio: 'browser' | 'headset' = 'browser') {
  await page.addInitScript((mode) => {
    window.localStorage.setItem('hermes.radio.audioMode', mode);
  }, audio);
  await page.addInitScript(installFakeStation, options);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ADMIN_USER) }),
  );
  await page.route('**/api/radio/profiles', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(PROFILES) }),
  );
  await page.route('**/api/radio/settings', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ default_profile: 0, step_hz: 1000 }),
    }),
  );
}

/** Read the commands the fake station received, in order. */
async function sentCommands(page: Page) {
  return page.evaluate(() =>
    // @ts-expect-error — test-only global bridge
    (window.__fakeStation.commands as Array<{ cmd: string; args: Record<string, unknown> }>),
  );
}

test.describe('operating screen', () => {
  test('connects and shows live state', async ({ page }) => {
    await setup(page);
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'HERMES Radio' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: /PTT · Mic off/i })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Direct frequency entry' })).toContainText(/7\s*\.100\.000/);
  });

  test('readonly role disables the controls', async ({ page }) => {
    await setup(page, { role: 'readonly' });
    await page.goto('/');

    await expect(page.getByText(/read-only/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: /hold to talk/i })).toBeDisabled();
    await expect(page.getByRole('button', { name: /step up/i })).toBeDisabled();
  });

  for (const [role, mic] of [['operator', '0'], ['user', '1'], ['operator', '1']] as const) {
    test(`Listen respects ${role} and mic preference ${mic} with a denied microphone`, async ({ page }) => {
      await setup(page, { role, noWebRtc: true });
      await page.addInitScript((enabled) => {
        localStorage.setItem('hermes.radio.micEnabled', enabled);
        navigator.mediaDevices.getUserMedia = async () => {
          sessionStorage.setItem('micRequested', 'yes');
          throw new DOMException('Denied', 'NotAllowedError');
        };
      }, mic);
      await page.goto('/');
      const wantsMic = role === 'operator' && mic === '1';
      const button = page.getByRole('button', { name: wantsMic ? /listen.*mic/i : /^Listen$/ });
      await expect(button).toBeEnabled();
      expect(await page.evaluate(() => sessionStorage.getItem('micRequested'))).toBeNull();
      await button.click();
      await expect.poll(async () => (await sentCommands(page)).filter(c => c.cmd === 'rtc.offer')).toEqual([
        { cmd: 'rtc.offer', args: expect.objectContaining({ rx: true, tx: false }) },
      ]);
      expect(await page.evaluate(() => sessionStorage.getItem('micRequested'))).toBe(wantsMic ? 'yes' : null);
      expect((await sentCommands(page)).some(c => c.cmd === 'radio.ptt')).toBe(false);
    });
  }

  test('tuning steps send radio.set', async ({ page }) => {
    await setup(page);
    await page.goto('/');
    await expect(page.getByRole('button', { name: /step up/i })).toBeEnabled();

    await page.getByRole('button', { name: /step up/i }).click();

    await expect
      .poll(async () => (await sentCommands(page)).some((c) => c.cmd === 'radio.set'))
      .toBe(true);
    const tune = (await sentCommands(page)).find((c) => c.cmd === 'radio.set');
    expect(tune?.args).toEqual({ frequency_hz: 7_101_000 });
  });

  test('selecting a mode sends radio.set', async ({ page }) => {
    await setup(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'LSB' }).click();

    await expect
      .poll(async () => (await sentCommands(page)).some((c) => c.cmd === 'radio.set' && c.args.mode))
      .toBe(true);
    const set = (await sentCommands(page)).find((c) => c.cmd === 'radio.set' && c.args.mode);
    expect(set?.args).toEqual({ mode: 'LSB' });
  });

  test('selecting a profile sends radio.select_profile', async ({ page }) => {
    await setup(page);
    await page.goto('/');

    await page.getByRole('combobox').selectOption('1');

    await expect
      .poll(async () => (await sentCommands(page)).some((c) => c.cmd === 'radio.select_profile'))
      .toBe(true);
    const sel = (await sentCommands(page)).find((c) => c.cmd === 'radio.select_profile');
    expect(sel?.args).toEqual({ profile: 1 });
  });

  test('holding PTT keys the transmitter', async ({ page }) => {
    // The station headset can transmit without a browser microphone.
    await setup(page, {}, 'headset');
    await page.goto('/');

    const hold = page.getByRole('button', { name: /hold to talk/i });
    await expect(hold).toBeEnabled();

    const box = await hold.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();

    await expect(page.getByRole('button', { name: /stop tx/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Rig controls/i })).toBeDisabled();
    const ptt = (await sentCommands(page)).find((c) => c.cmd === 'radio.ptt');
    expect(ptt?.args).toEqual({ on: true });

    await page.mouse.up();
    await expect(page.getByRole('button', { name: /hold to talk/i })).toBeVisible();
  });

  test('TX warnings stay visible after release and never unkey the operator', async ({ page }) => {
    await setup(page, {}, 'headset');
    await page.goto('/');
    const hold = page.getByRole('button', { name: /hold to talk/i });
    await expect(hold).toBeEnabled();
    await hold.hover();
    await page.mouse.down();
    await expect(page.getByRole('button', { name: /stop tx/i })).toBeVisible();

    const update = (patch: Record<string, boolean>) => page.evaluate((data) => {
      // @ts-expect-error — test-only global bridge
      window.__fakeStation.setState(data);
    }, patch);
    await update({ power_alert: true });
    await expect(page.getByText(/TX active · Power limit exceeded/)).toBeVisible();
    await update({ meter_alert: true });
    await expect(page.getByText(/Power or SWR readings failed/)).toBeVisible();
    const ptt = async () => (await sentCommands(page)).filter(c => c.cmd === 'radio.ptt').map(c => c.args.on);
    expect(await ptt()).toEqual([true]);

    await page.mouse.up();
    await expect(page.getByText(/Last TX · Power limit exceeded/)).toBeVisible();
    expect(await ptt()).toEqual([true, false]);
    await expect(hold).toBeEnabled();

    await update({ tx: true, meter_alert: false, power_alert: false });
    await expect(page.getByText(/Power limit exceeded/)).toHaveCount(0);
    await update({ tx: false, protection: true });
    await expect(page.getByText(/High-SWR protection is active/)).toBeVisible();
    await expect(hold).toBeDisabled();
  });

  test('PTT refusal clears without another press', async ({ page }) => {
    await setup(page, { pttError: 'no_ptt' }, 'headset');
    await page.goto('/');

    const hold = page.getByRole('button', { name: /hold to talk/i });
    await expect(hold).toBeEnabled();

    const box = await hold.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.mouse.up();

    const notice = page.getByText(/PTT was unavailable/i);
    await expect(notice).toBeVisible();
    await expect(notice).toBeHidden();
    expect((await sentCommands(page)).filter(c => c.cmd === 'radio.ptt')).toHaveLength(1);
    // The button is not keyed.
    await expect(page.getByRole('button', { name: /hold to talk/i })).toBeVisible();
  });

  test('discovers and renders rig controls', async ({ page }) => {
    await setup(page, {
      controls: {
        AF: { kind: 'level', value: 0.5 },
        NB: { kind: 'func', value: false },
      },
    });
    await page.goto('/');

    // Promoted AF renders in the always-visible levels strip.
    await expect(page.getByRole('slider', { name: 'AF' })).toBeVisible();
    // Secondary controls are organised in the rig controls modal.
    await page.getByRole('button', { name: /Rig controls/i }).click();
    await expect(page.getByRole('switch', { name: 'NB' })).toBeVisible();
  });

  test('isolates failed CAT reads and loads VOX beyond the live watch', async ({ page }) => {
    const levels = Object.fromEntries(
      Array.from({ length: 28 }, (_, i) => ['L' + i, { kind: 'level', value: 0.3 }]),
    );
    await setup(page, {
      controls: {
        AF: { kind: 'level', value: 0.5 },
        APF: { kind: 'level', value: 0 },
        IF: { kind: 'level', value: 0 },
        RF: { kind: 'level', value: 0.9 },
        ...levels,
        VOX: { kind: 'func', value: true },
      },
      failedReads: ['APF', 'IF'],
    });
    await page.goto('/');
    await expect(page.getByRole('slider', { name: 'RF', exact: true })).toHaveValue('0.9');
    await page.getByRole('button', { name: /Rig controls/i }).click();
    await expect(page.getByRole('switch', { name: 'VOX' })).toBeChecked();
    const commands = await sentCommands(page);
    const watched = commands.find((c) => c.cmd === 'rig.watch')?.args.names;
    expect(watched).toEqual(['AF', 'RF', ...Object.keys(levels)]);
    expect(commands.some((c) => c.cmd === 'rig.set')).toBe(false);
  });

  test('remembers rig controls across reloads without changing the radio', async ({ page }) => {
    await setup(page, {
      controls: {
        RF: { kind: 'level', value: 0.75 },
        MICGAIN: { kind: 'level', value: 0.3 },
      },
    });
    await page.goto('/');

    // Promoted RF renders in the always-visible strip; MICGAIN lives in the modal.
    const gain = page.getByRole('slider', { name: 'RF' });
    await expect(gain).toHaveValue('0.75');
    await page.getByRole('button', { name: /Rig controls/i }).click();
    const mic = page.getByRole('slider', { name: 'MICGAIN' });
    await expect(mic).toBeVisible();

    await page.reload();
    await expect(gain).toHaveValue('0.75');
    await page.getByRole('button', { name: /Rig controls/i }).click();
    await expect(mic).toBeVisible();
    expect((await sentCommands(page)).filter(({ cmd }) => ['rig.set', 'radio.set', 'radio.ptt'].includes(cmd))).toEqual([]);
  });

  test('setting a rig control sends rig.set', async ({ page }) => {
    await setup(page, {
      controls: {
        AF: { kind: 'level', value: 0.5 },
        NB: { kind: 'func', value: false },
      },
    });
    await page.goto('/');

    await page.getByRole('button', { name: /Rig controls/i }).click();
    const nb = page.getByRole('switch', { name: 'NB' });
    await expect(nb).toBeVisible();
    await nb.click();

    await expect
      .poll(async () => (await sentCommands(page)).some((c) => c.cmd === 'rig.set'))
      .toBe(true);
    const set = (await sentCommands(page)).find((c) => c.cmd === 'rig.set');
    expect(set?.args).toEqual({ name: 'NB', value: true });
  });

  test('rig controls modal swallows operating hotkeys', async ({ page }) => {
    await setup(page, {
      controls: {
        AF: { kind: 'level', value: 0.5 },
        NB: { kind: 'func', value: false },
      },
    }, 'headset');
    await page.goto('/');

    await page.getByRole('button', { name: /Rig controls/i }).click();
    const heading = page.getByRole('heading', { name: 'Rig controls' });
    await expect(heading).toBeVisible();
    // Click the non-focusable heading so focus lands on the dialog (not a
    // button/input); the window hotkeys must still not key or tune the radio.
    await heading.click();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Space');

    const commands = await sentCommands(page);
    expect(commands.some((c) => c.cmd === 'radio.set')).toBe(false);
    expect(commands.some((c) => c.cmd === 'radio.ptt')).toBe(false);
  });
});
