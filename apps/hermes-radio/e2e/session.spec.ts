import { test, expect } from '@playwright/test';

/**
 * hermes-radio — session lifecycle E2E.
 *
 * Injects a fake `hermes.v1` WebSocket (via `addInitScript`) so the test can
 * exercise the safety path: when the socket closes while the operator is
 * holding PTT, the button must release immediately and never re-key.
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

const RADIO_STATE = {
  active_profile: 0,
  tx: false,
  frequency_hz: 7_100_000,
  mode: 'USB',
  backend: 'sbitx',
};

/**
 * Installed on the page before the app boots: a daemon-like WebSocket.
 * `addInitScript` serializes this function and passes `initialState` as its
 * argument, so it must not close over any test-scope variables.
 */
function installFakeStation(initialState: typeof RADIO_STATE) {
  const station = {
    sockets: [] as Array<{ close: (code?: number) => void }>,
    closeAll: () => {
      station.sockets.forEach((socket) => socket.close(1000));
    },
  };
  // @ts-expect-error — test-only global bridge
  window.__fakeStation = station;

  class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = FakeWebSocket.CONNECTING;
    binaryType = 'blob';
    onopen: ((e: unknown) => void) | null = null;
    onmessage: ((e: { data: string }) => void) | null = null;
    onclose: ((e: { code: number }) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    private seq = 1;
    private tx = false;

    constructor(public url: string, public protocols?: string | string[]) {
      station.sockets.push(this);
      setTimeout(() => this.open(), 0);
    }

    private open() {
      this.readyState = FakeWebSocket.OPEN;
      this.onopen?.({});
      this.receive({
        type: 'hello',
        protocol: 'hermes.v1',
        service: 'hermes-radio-daemon',
        version: '1',
        role: 'operator',
      });
    }

    send(data: string) {
      const frame = JSON.parse(data);
      if (frame.type === 'subscribe' && frame.topics?.includes('radio.state')) {
        this.receive({
          type: 'event',
          topic: 'radio.state',
          seq: this.seq,
          ts: new Date().toISOString(),
          snapshot: true,
          data: { ...initialState, tx: this.tx },
        });
      } else if (frame.type === 'cmd' && frame.cmd === 'radio.ptt') {
        this.tx = Boolean(frame.args?.on);
        setTimeout(() => {
          this.receive({ type: 'reply', id: frame.id, ok: true, data: {} });
          this.seq += 1;
          this.receive({
            type: 'event',
            topic: 'radio.state',
            seq: this.seq,
            ts: new Date().toISOString(),
            snapshot: false,
            data: { tx: this.tx },
          });
        }, 0);
      } else if (frame.type === 'cmd') {
        setTimeout(() => {
          this.receive({ type: 'reply', id: frame.id, ok: true, data: {} });
        }, 0);
      }
    }

    private receive(data: unknown) {
      this.onmessage?.({ data: JSON.stringify(data) });
    }

    close(code = 1000) {
      this.readyState = FakeWebSocket.CLOSED;
      this.onclose?.({ code });
    }
  }

  window.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
}

test.describe('session lifecycle', () => {
  test.beforeEach(async ({ page }) => {
    // Exercise PTT independently of browser microphone permissions.
    await page.addInitScript(() => {
      window.localStorage.setItem('hermes.radio.audioMode', 'headset');
    });
    await page.addInitScript(installFakeStation, RADIO_STATE);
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
        body: JSON.stringify({ step_hz: 1000 }),
      }),
    );
  });

  test('releases PTT when the socket closes while held', async ({ page }) => {
    await page.goto('/');

    // Wait for the station to connect and deliver radio state.
    const hold = page.getByRole('button', { name: /hold to talk/i });
    await expect(hold).toBeEnabled();

    // Hold PTT with a real pointer press.
    const box = await hold.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();

    // The station accepts the key.
    await expect(page.getByRole('button', { name: /stop tx/i })).toBeVisible();

    // Drop the socket while the operator is still holding.
    await page.evaluate(() => {
      // @ts-expect-error — test-only global bridge
      window.__fakeStation.closeAll();
    });
    await page.mouse.up();

    // PTT must be released and never re-key over a dead socket.
    await expect(page.getByRole('button', { name: /hold to talk/i })).toBeVisible();
  });
});
