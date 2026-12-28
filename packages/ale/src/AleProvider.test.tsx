import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render } from '@testing-library/react';
import { AleProvider, useAle } from './AleProvider';
import type { AleContextValue } from './AleProvider';
import type { WsTopicEvent } from '@hermes/shared-auth';

const { useWebSocket } = vi.hoisted(() => ({ useWebSocket: vi.fn() }));

vi.mock('@hermes/shared-auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hermes/shared-auth')>();
  return { ...actual, useWebSocket };
});

let ctx: AleContextValue | null = null;

function Probe() {
  ctx = useAle();
  return null;
}

type Handler = (event: WsTopicEvent) => void;
const handlers = new Map<string, Handler>();

function stateEvent(data: unknown, overrides: Partial<WsTopicEvent> = {}): WsTopicEvent {
  return {
    topic: 'ale.state',
    seq: 0,
    ts: '2026-12-21T00:00:00Z',
    snapshot: true,
    data,
    ...overrides,
  };
}

function renderProvider() {
  const sendCommand = vi.fn();
  useWebSocket.mockReturnValue({
    connectionState: 'connected',
    hello: { role: 'operator' },
    subscribe: vi.fn((topic: string, handler: Handler) => {
      handlers.set(topic, handler);
      return vi.fn();
    }),
    sendCommand,
  });
  const view = render(
    <AleProvider>
      <Probe />
    </AleProvider>,
  );
  return { sendCommand, rerender: view.rerender };
}

beforeEach(() => {
  handlers.clear();
  ctx = null;
  useWebSocket.mockReset();
});

describe('AleProvider', () => {
  it('subscribes to ale.state and ale.events', () => {
    const { sendCommand } = renderProvider();
    const subscribe = useWebSocket.mock.results[0]?.value.subscribe;
    expect(subscribe).toHaveBeenCalledWith('ale.state', expect.any(Function));
    expect(subscribe).toHaveBeenCalledWith('ale.events', expect.any(Function));
    expect(sendCommand).toBeDefined();
  });

  it('exposes the role, connection state and commands', () => {
    renderProvider();
    expect(ctx?.role).toBe('operator');
    expect(ctx?.connectionState).toBe('connected');
    expect(typeof ctx?.accept).toBe('function');
    expect(typeof ctx?.reject).toBe('function');
  });

  it('defaults the role to null before the hello frame arrives', () => {
    useWebSocket.mockReturnValue({
      connectionState: 'connecting',
      hello: null,
      subscribe: vi.fn(() => vi.fn()),
      sendCommand: vi.fn(),
    });
    render(
      <AleProvider>
        <Probe />
      </AleProvider>,
    );
    expect(ctx?.role).toBeNull();
  });

  it('applies an ale.state event to the store', () => {
    renderProvider();
    act(() => {
      handlers.get('ale.state')?.(
        stateEvent({ running: true, mode: 'listen', state: 'IDLE' }, { snapshot: true, seq: 1 }),
      );
    });
    expect(ctx?.state).toMatchObject({ running: true, mode: 'listen', state: 'IDLE' });
  });

  it('appends an ale.events event to the ring', () => {
    renderProvider();
    act(() => {
      handlers.get('ale.events')?.({
        topic: 'ale.events',
        seq: 0,
        ts: '2026-12-21T00:00:00Z',
        snapshot: true,
        data: { id: 1, at: '2026-12-21T00:00:00Z', kind: 'call', peer: 'PU2UIT3' },
      });
    });
    expect(ctx?.events).toHaveLength(1);
    expect(ctx?.events[0]?.id).toBe(1);
  });

  it('clears the event ring when the connection drops', () => {
    const { sendCommand, rerender } = renderProvider();
    act(() => {
      handlers.get('ale.events')?.({
        topic: 'ale.events',
        seq: 0,
        ts: '2026-12-21T00:00:00Z',
        snapshot: true,
        data: { id: 1, at: '2026-12-21T00:00:00Z', kind: 'call', peer: 'PU2UIT3' },
      });
    });
    expect(ctx?.events).toHaveLength(1);

    useWebSocket.mockReturnValue({
      connectionState: 'reconnecting',
      hello: { role: 'operator' },
      subscribe: vi.fn(() => vi.fn()),
      sendCommand,
    });
    act(() => {
      rerender(
        <AleProvider>
          <Probe />
        </AleProvider>,
      );
    });

    expect(ctx?.events).toHaveLength(0);
  });

  it('routes commands through sendCommand', async () => {
    const { sendCommand } = renderProvider();
    sendCommand.mockResolvedValue({ running: true, mode: 'listen', state: 'LINKED' });

    await act(async () => {
      await ctx?.accept();
    });
    expect(sendCommand).toHaveBeenCalledWith('ale.accept', {});
  });

  it('refresh bumps the resync token and re-subscribes', () => {
    const { sendCommand } = renderProvider();
    const subscribe = useWebSocket.mock.results[0]?.value.subscribe;
    const before = subscribe.mock.calls.length;

    act(() => {
      ctx?.refresh();
    });

    expect(subscribe.mock.calls.length).toBeGreaterThan(before);
    expect(sendCommand).toBeDefined();
  });
});

describe('useAle', () => {
  it('throws when used outside AleProvider', () => {
    expect(() => render(<Probe />)).toThrow('useAle must be used within <AleProvider>');
  });
});
