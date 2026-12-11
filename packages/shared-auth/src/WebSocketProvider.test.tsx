import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render } from '@testing-library/react';
import { WebSocketProvider } from './WebSocketProvider';
import { useWebSocket, HermesCommandError, type WebSocketContextValue } from './useWebSocket';

class MockWebSocket {
  static OPEN = 1;
  static instances: MockWebSocket[] = [];

  binaryType: BinaryType = 'blob';
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((msg: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  send = vi.fn();
  close = vi.fn();

  constructor(
    public url: string,
    public protocols?: string | string[],
  ) {
    MockWebSocket.instances.push(this);
  }

  open() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  message(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }

  serverClose(code = 1000) {
    this.readyState = 3;
    this.onclose?.({ code } as CloseEvent);
  }
}

let ctx: WebSocketContextValue | null = null;

function Probe() {
  ctx = useWebSocket();
  return null;
}

/** Render the provider, take the socket, and run its open handler. */
function connect() {
  render(
    <WebSocketProvider>
      <Probe />
    </WebSocketProvider>,
  );
  const socket = MockWebSocket.instances[0];
  act(() => socket.open());
  return socket;
}

/** Build a little-endian frame: u8 kind, u8 version, u16 flags, u32 seq, u32 rate. */
function binaryFrame(kind: number, seq = 42, rate = 48_000): ArrayBuffer {
  const payload = new Uint8Array([1, 2, 3, 4]);
  const buffer = new ArrayBuffer(12 + payload.byteLength);
  const view = new DataView(buffer);
  view.setUint8(0, kind);
  view.setUint8(1, 1);
  view.setUint16(2, 0, true);
  view.setUint32(4, seq, true);
  view.setUint32(8, rate, true);
  new Uint8Array(buffer, 12).set(payload);
  return buffer;
}

beforeEach(() => {
  MockWebSocket.instances = [];
  ctx = null;
  vi.stubGlobal('WebSocket', MockWebSocket);
});

describe('WebSocketProvider binary frames', () => {
  it('sets binaryType to arraybuffer and keeps text frames working', () => {
    const socket = connect();

    expect(socket.binaryType).toBe('arraybuffer');

    act(() => {
      socket.message(
        JSON.stringify({
          type: 'hello',
          protocol: 'hermes.v1',
          service: 'hermes-radio-daemon',
          version: '1',
          role: 'operator',
        }),
      );
    });

    expect(ctx?.hello?.role).toBe('operator');
    expect(ctx?.connectionState).toBe('connected');
  });

  it('dispatches a parsed frame to the handler for its kind', () => {
    const socket = connect();
    const handler = vi.fn();

    act(() => {
      ctx?.subscribeBinary(3, handler);
    });
    act(() => socket.message(binaryFrame(3)));

    expect(handler).toHaveBeenCalledTimes(1);
    const frame = handler.mock.calls[0][0];
    expect(frame.kind).toBe(3);
    expect(frame.version).toBe(1);
    expect(frame.flags).toBe(0);
    expect(frame.seq).toBe(42);
    expect(frame.sampleRate).toBe(48_000);
    expect(frame.payload.byteLength).toBe(4);
    expect(new Uint8Array(frame.payload)).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it('does not deliver a frame to handlers of another kind', () => {
    const socket = connect();
    const rx = vi.fn();
    const tx = vi.fn();

    act(() => {
      ctx?.subscribeBinary(3, rx);
      ctx?.subscribeBinary(4, tx);
    });
    act(() => socket.message(binaryFrame(4)));

    expect(rx).not.toHaveBeenCalled();
    expect(tx).toHaveBeenCalledTimes(1);
  });

  it('stops delivery after the handler unsubscribes', () => {
    const socket = connect();
    const handler = vi.fn();
    let unsubscribe = () => {};

    act(() => {
      unsubscribe = ctx!.subscribeBinary(3, handler);
    });
    act(() => unsubscribe());
    act(() => socket.message(binaryFrame(3)));

    expect(handler).not.toHaveBeenCalled();
  });

  it('does no binary work while no handler is registered', () => {
    const socket = connect();
    const handler = vi.fn();

    // Sent with no subscriber: must not throw and must not be buffered.
    act(() => socket.message(binaryFrame(3)));

    act(() => {
      ctx?.subscribeBinary(3, handler);
    });
    expect(handler).not.toHaveBeenCalled();

    act(() => socket.message(binaryFrame(3)));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('ignores binary frames shorter than the header', () => {
    const socket = connect();
    const handler = vi.fn();

    act(() => {
      ctx?.subscribeBinary(3, handler);
    });
    act(() => socket.message(new ArrayBuffer(8)));

    expect(handler).not.toHaveBeenCalled();
  });
});

describe('WebSocketProvider command errors', () => {
  it('rejects a failed command with the daemon code, message and command id', async () => {
    const socket = connect();
    let error: unknown;
    const promise = ctx!.sendCommand('radio.ptt', { on: true }).catch((e) => {
      error = e;
    });

    const sent = JSON.parse(socket.send.mock.calls[0][0] as string);
    expect(sent).toMatchObject({ type: 'cmd', cmd: 'radio.ptt', args: { on: true } });

    act(() => {
      socket.message(
        JSON.stringify({
          type: 'reply',
          id: sent.id,
          ok: false,
          error: { code: 'no_ptt', message: 'Another operator holds PTT' },
        }),
      );
    });
    await promise;

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(HermesCommandError);
    const commandError = error as HermesCommandError;
    expect(commandError.name).toBe('HermesCommandError');
    expect(commandError.code).toBe('no_ptt');
    expect(commandError.commandId).toBe(sent.id);
    expect(commandError.message).toBe('Another operator holds PTT');
  });

  it('keeps the rate_limited code for countdown handling', async () => {
    const socket = connect();
    let error: unknown;
    const promise = ctx!.sendCommand('radio.ptt', { on: true }).catch((e) => {
      error = e;
    });

    const sent = JSON.parse(socket.send.mock.calls[0][0] as string);
    act(() => {
      socket.message(
        JSON.stringify({
          type: 'reply',
          id: sent.id,
          ok: false,
          error: { code: 'rate_limited', message: 'Too many transmissions' },
        }),
      );
    });
    await promise;

    expect((error as HermesCommandError).code).toBe('rate_limited');
  });

  it('resolves the reply data on success', async () => {
    const socket = connect();
    const promise = ctx!.sendCommand('radio.ptt', { on: false });

    const sent = JSON.parse(socket.send.mock.calls[0][0] as string);
    act(() => {
      socket.message(JSON.stringify({ type: 'reply', id: sent.id, ok: true, data: { tx: false } }));
    });

    await expect(promise).resolves.toEqual({ tx: false });
  });

  it('rejects in-flight commands with connection_closed when the socket drops', async () => {
    const socket = connect();
    let error: unknown;
    const promise = ctx!.sendCommand('radio.ptt', { on: true }).catch((e) => {
      error = e;
    });

    act(() => socket.serverClose());
    await promise;

    expect(error).toBeInstanceOf(HermesCommandError);
    const commandError = error as HermesCommandError;
    expect(commandError.code).toBe('connection_closed');
    expect(commandError.commandId).not.toBe('');
  });

  it('rejects with not_connected when there is no open socket', async () => {
    render(
      <WebSocketProvider>
        <Probe />
      </WebSocketProvider>,
    );
    const socket = MockWebSocket.instances[0];

    await expect(ctx!.sendCommand('radio.ptt')).rejects.toMatchObject({
      name: 'HermesCommandError',
      code: 'not_connected',
    });
    expect(socket.send).not.toHaveBeenCalled();
  });
});

describe('WebSocketProvider session expiry', () => {
  it('flags the expiry and stops reconnecting on close code 1008', () => {
    vi.useFakeTimers();
    try {
      const socket = connect();
      act(() => socket.serverClose(1008));

      expect(ctx?.sessionExpired).toBe(true);
      expect(ctx?.connectionState).toBe('disconnected');

      // No reconnect: no new socket is created even after a long wait.
      act(() => {
        vi.advanceTimersByTime(60_000);
      });
      expect(MockWebSocket.instances.length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reconnects on a normal close (not 1008)', () => {
    vi.useFakeTimers();
    try {
      const socket = connect();
      act(() => socket.serverClose(1000));

      expect(ctx?.sessionExpired).toBe(false);
      expect(ctx?.connectionState).toBe('reconnecting');

      act(() => {
        vi.advanceTimersByTime(60_000);
      });
      expect(MockWebSocket.instances.length).toBeGreaterThan(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
