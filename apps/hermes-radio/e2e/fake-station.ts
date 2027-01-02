import type { Mode, RigControlKind } from '@hermes/api';

/**
 * A fake `hermes.v1` station for Playwright E2E tests.
 *
 * Injected via `page.addInitScript(installFakeStation, options)` before the app
 * boots. `addInitScript` serializes the function and its argument, so options
 * must be plain JSON and the function must not close over test-scope values.
 *
 * It implements the daemon surface the operating page touches: the `hello`
 * frame (role), `radio.state` and `radio.rig` subscriptions, and replies for
 * `radio.ptt`, `radio.set`, `radio.select_profile`, `radio.reset_protection`,
 * `rig.get`, `rig.set`, `rig.watch`, `rtc.offer` and `rtc.close`. Every
 * received command is recorded on `window.__fakeStation.commands` so tests can
 * assert what the app sent.
 */

export interface FakeRigControl {
  kind: RigControlKind;
  value: number | boolean;
}

export interface FakeStationOptions {
  /** Role reported in `hello`. Defaults to `operator`. */
  role?: 'operator' | 'user' | 'readonly';
  /** Initial `radio.state` snapshot (merged over a minimal default). */
  state?: Record<string, unknown>;
  /** Controls the fake rig reports, keyed by Hamlib token name. */
  controls?: Record<string, FakeRigControl>;
  /** Advertised names that refuse CAT reads in the current mode. */
  failedReads?: string[];
  /** Reply to `rtc.offer` with `not_supported` (no WebRTC build). */
  noWebRtc?: boolean;
  /** Reply to `radio.ptt` with this error code (e.g. `no_ptt`, `busy`). */
  pttError?: string;
}

interface FakeSocket {
  close: (code?: number) => void;
  receive: (data: unknown) => void;
}

interface FakeStation {
  sockets: FakeSocket[];
  commands: Array<{ cmd: string; args: Record<string, unknown> }>;
  closeAll: () => void;
  setState: (patch: Record<string, unknown>) => void;
  setRig: (name: string, value: number | boolean) => void;
}

export function installFakeStation(options: FakeStationOptions = {}) {
  // NOTE: everything below must be self-contained — `addInitScript` serializes
  // only this function body, so it cannot reference module-scope helpers.
  const rigBucketKey = (kind: RigControlKind): 'levels' | 'funcs' | 'parms' =>
    kind === 'func' ? 'funcs' : kind === 'parm' ? 'parms' : 'levels';
  const rigBucket = (
    name: string,
    kind: RigControlKind,
    value: number | boolean,
  ): Record<string, Record<string, number | boolean>> => ({
    [rigBucketKey(kind)]: { [name]: value },
  });

  const role = options.role ?? 'operator';
  const state: Record<string, unknown> = {
    active_profile: 0,
    tx: false,
    frequency_hz: 7_100_000,
    mode: 'USB' as Mode,
    backend: 'sbitx',
    ...(options.state ?? {}),
  };
  const controls: Record<string, FakeRigControl> = { ...(options.controls ?? {}) };
  let watched: string[] = [];
  let seq = 1;

  const station: FakeStation = {
    sockets: [],
    commands: [],
    closeAll: () => {
      station.sockets.forEach((socket) => socket.close(1000));
    },
    setState: (patch) => {
      Object.assign(state, patch);
      broadcast('radio.state', patch);
    },
    setRig: (name, value) => {
      const control = controls[name];
      if (!control) return;
      control.value = value;
      broadcast('radio.rig', rigBucket(name, control.kind, value));
    },
  };
  // @ts-expect-error — test-only global bridge
  window.__fakeStation = station;

  function broadcast(topic: string, data: unknown, snapshot = false) {
    station.sockets.forEach((socket) => {
      socket.receive({
        type: 'event',
        topic,
        seq,
        ts: new Date().toISOString(),
        snapshot,
        data,
      });
    });
    seq += 1;
  }

  function rigValues(names?: string[]): Record<string, Record<string, unknown>> {
    const values: Record<string, Record<string, unknown>> = { levels: {}, funcs: {}, parms: {} };
    for (const [name, control] of Object.entries(controls)) {
      if (names && !names.includes(name)) continue;
      values[rigBucketKey(control.kind)][name] = control.value;
    }
    return values;
  }

  // The capability list for `rig.controls`: levels, then functions, then
  // parameters, each with a plausible range. Derived from the test's controls.
  function rigCapabilities(): Array<Record<string, unknown>> {
    const order: Record<RigControlKind, number> = { level: 0, func: 1, parm: 2 };
    return Object.entries(controls)
      .sort(([, a], [, b]) => order[a.kind] - order[b.kind])
      .map(([name, control]) => {
        if (control.kind === 'func') {
          return { name, kind: 'func', type: 'bool', get: true, set: true, min: null, max: null, step: null };
        }
        if (control.kind === 'parm') {
          return { name, kind: 'parm', type: 'int', get: true, set: true, min: 0, max: 100, step: 1 };
        }
        return { name, kind: 'level', type: 'float', get: true, set: true, min: 0, max: 1, step: 0.01 };
      });
  }

  class FakeWebSocket implements FakeSocket {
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
        role,
        topics: ['radio.state', 'radio.rig', 'radio.spectrum.rx'],
        commands: [
          'radio.set',
          'radio.select_profile',
          'radio.ptt',
          'radio.reset_protection',
          'rig.controls',
          'rig.get',
          'rig.set',
          'rig.watch',
          'rtc.offer',
          'rtc.close',
        ],
      });
    }

    send(data: string) {
      const frame = JSON.parse(data) as {
        type: string;
        id?: string;
        topics?: string[];
        cmd?: string;
        args?: Record<string, unknown>;
      };
      this.handle(frame);
    }

    private handle(frame: {
      type: string;
      id?: string;
      topics?: string[];
      cmd?: string;
      args?: Record<string, unknown>;
    }) {
      if (frame.type === 'subscribe') {
        for (const topic of frame.topics ?? []) {
          if (topic === 'radio.state') {
            this.reply(frame.id, true, {});
            broadcast('radio.state', { ...state }, true);
          } else if (topic === 'radio.rig') {
            this.reply(frame.id, true, {});
            broadcast('radio.rig', rigValues(watched), true);
          }
        }
        return;
      }

      if (frame.type !== 'cmd') return;
      const id = frame.id;
      const args = frame.args ?? {};
      station.commands.push({ cmd: frame.cmd ?? '', args });

      switch (frame.cmd) {
        case 'radio.ptt': {
          if (options.pttError) {
            this.replyError(id, options.pttError, 'another operator is transmitting');
            return;
          }
          const on = Boolean(args.on);
          state.tx = on;
          this.reply(id, true, {});
          broadcast('radio.state', { tx: on });
          return;
        }
        case 'radio.set': {
          Object.assign(state, args);
          this.reply(id, true, {});
          broadcast('radio.state', args);
          return;
        }
        case 'radio.select_profile': {
          state.active_profile = args.profile;
          this.reply(id, true, {});
          broadcast('radio.state', { active_profile: args.profile });
          return;
        }
        case 'radio.reset_protection': {
          state.protection = false;
          this.reply(id, true, {});
          broadcast('radio.state', { protection: false });
          return;
        }
        case 'rig.controls': {
          this.reply(id, true, { controls: rigCapabilities() });
          return;
        }
        case 'rig.get': {
          const names = (args.names as string[] | undefined) ?? [];
          for (const name of names) {
            if (options.failedReads?.includes(name)) {
              this.replyError(id, 'rig_timeout', name + ': CAT read failed');
              return;
            }
            if (!controls[name]) {
              this.replyError(id, 'not_supported', `${name}: this rig has no such control`);
              return;
            }
          }
          this.reply(id, true, rigValues(names));
          return;
        }
        case 'rig.set': {
          const name = args.name as string;
          const value = args.value as number | boolean;
          const control = controls[name];
          if (!control) {
            this.replyError(id, 'not_supported', `${name}: this rig has no such control`);
            return;
          }
          control.value = value;
          this.reply(id, true, rigBucket(name, control.kind, value));
          broadcast('radio.rig', rigBucket(name, control.kind, value));
          return;
        }
        case 'rig.watch': {
          watched = args.names as string[];
          this.reply(id, true, { names: args.names, interval_ms: args.interval_ms ?? 1000 });
          return;
        }
        case 'rtc.offer': {
          if (options.noWebRtc) {
            this.replyError(id, 'not_supported', 'WebRTC is not built in this station');
          } else {
            this.reply(id, true, { sdp: 'v=0' });
          }
          return;
        }
        case 'rtc.close': {
          this.reply(id, true, {});
          return;
        }
        default:
          this.reply(id, true, {});
      }
    }

    private reply(id: string | undefined, ok: boolean, data: unknown) {
      if (!id) return;
      this.receive({ type: 'reply', id, ok, data });
    }

    private replyError(id: string | undefined, code: string, message: string) {
      if (!id) return;
      this.receive({ type: 'reply', id, ok: false, error: { code, message } });
    }

    receive(data: unknown) {
      this.onmessage?.({ data: JSON.stringify(data) });
    }

    close(code = 1000) {
      this.readyState = FakeWebSocket.CLOSED;
      this.onclose?.({ code });
    }
  }

  window.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
}
