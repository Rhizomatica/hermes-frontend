'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  HermesCommandError,
  WebSocketContext,
  type WebSocketContextValue,
  type WebSocketState,
  type WsBinaryFrame,
  type WsBinaryHandler,
  type WsHello,
  type WsTopicEvent,
} from './useWebSocket';
import { wsUrl } from './appUrls';

export type { WebSocketContextValue, WebSocketState, WsBinaryFrame, WsBinaryHandler, WsHello, WsTopicEvent };

const WS_PROTOCOLS = ['hermes.v1'];
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_MAX_MS = 30_000;

/** Little-endian binary header: u8 kind, u8 version, u16 flags, u32 seq, u32 sample_rate. */
const BINARY_HEADER_BYTES = 12;

interface ServerReply {
  type: 'reply';
  id: string;
  ok: boolean;
  data?: unknown;
  error?: { code: string; message: string };
}

interface ServerEventFrame {
  type: 'event';
  topic: string;
  seq: number;
  ts: string;
  snapshot?: boolean;
  data: unknown;
}

/**
 * WebSocketProvider — connects to the hermes-radio-daemon station API
 * (`hermes.v1` at `/api/v2/ws`).
 *
 * Implements the daemon's `hermes.v1` contract (api-ws.yaml):
 *   - `hermes.v1` subprotocol (the daemon refuses anything else with 426)
 *   - server-driven `hello` (role, user, locale, topics, commands) and a
 *     `heartbeat` every 5 s
 *   - topic subscriptions via `subscribe`/`unsubscribe` frames, answered by
 *     `event` frames (`{ type: "event", topic, seq, ts, snapshot, data }`)
 *   - commands via `cmd` frames, answered by exactly one `reply`
 *   - reconnect with exponential backoff + jitter (1s → 30s); on reconnect the
 *     provider re-subscribes every currently-watched topic
 */
export function WebSocketProvider({ children }: { children: ReactNode }) {
  const wsRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef<Map<string, Set<(event: WsTopicEvent) => void>>>(new Map());
  const binaryHandlersRef = useRef<Map<number, Set<WsBinaryHandler>>>(new Map());
  const pendingRef = useRef<
    Map<string, { resolve: (value: unknown) => void; reject: (err: Error) => void }>
  >(new Map());
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempt = useRef(0);
  const disposedRef = useRef(false);
  const idCounter = useRef(0);
  const [state, setState] = useState<WebSocketState>('connecting');
  const [hello, setHello] = useState<WsHello | null>(null);
  const [lastEvent, setLastEvent] = useState<WsTopicEvent | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const nextId = useCallback(() => {
    idCounter.current += 1;
    return String(idCounter.current);
  }, []);

  const sendJson = useCallback((frame: unknown) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(frame));
  }, []);

  const resubscribeAll = useCallback(() => {
    for (const topic of handlersRef.current.keys()) {
      sendJson({ type: 'subscribe', id: nextId(), topics: [topic] });
    }
  }, [sendJson, nextId]);

  const connect = useCallback(() => {
    if (disposedRef.current) return;

    setState((prev) => (prev === 'connected' ? 'connecting' : prev));
    setHello(null);
    setSessionExpired(false);

    // Derived from `location` after mount; nginx proxies `/ws` on each port.
    const url = wsUrl();
    if (!url) return;
    const ws = new WebSocket(url, WS_PROTOCOLS);
    ws.binaryType = 'arraybuffer';

    ws.onopen = () => {
      if (disposedRef.current) {
        ws.close();
        return;
      }
      reconnectAttempt.current = 0;
      setState('connected');
      // Restore any subscriptions established before the (re)connection.
      resubscribeAll();
    };

    ws.onmessage = (msg: MessageEvent) => {
      if (typeof msg.data !== 'string') {
        // Drop binary frames cheaply when nobody is listening.
        if (binaryHandlersRef.current.size === 0) return;
        if (!(msg.data instanceof ArrayBuffer)) return;
        const frame = parseBinaryFrame(msg.data);
        if (!frame) return;
        binaryHandlersRef.current.get(frame.kind)?.forEach((h) => h(frame));
        return;
      }
      let frame: unknown;
      try {
        frame = JSON.parse(msg.data);
      } catch {
        return; // ignore malformed frames
      }

      const typed = frame as { type?: string };
      if (!typed?.type) return;

      switch (typed.type) {
        case 'hello':
          setHello(frame as WsHello);
          return;
        case 'heartbeat':
          return; // station clock; nothing to do client-side
        case 'reply': {
          const reply = frame as ServerReply;
          const pending = pendingRef.current.get(reply.id);
          if (!pending) return;
          pendingRef.current.delete(reply.id);
          if (reply.ok) pending.resolve(reply.data);
          else
            pending.reject(
              new HermesCommandError(
                reply.error?.code ?? 'unknown',
                reply.error?.message ?? reply.error?.code ?? 'Command failed',
                reply.id,
              ),
            );
          return;
        }
        case 'event': {
          const ev = frame as ServerEventFrame;
          const topicEvent: WsTopicEvent = {
            topic: ev.topic,
            seq: ev.seq,
            ts: ev.ts,
            snapshot: ev.snapshot === true,
            data: ev.data,
          };
          setLastEvent(topicEvent);
          const handlers = handlersRef.current.get(ev.topic);
          if (handlers) handlers.forEach((h) => h(topicEvent));
          return;
        }
        default:
          return;
      }
    };

    ws.onclose = (event: CloseEvent) => {
      // Reject any in-flight commands; their transport is gone.
      for (const [id, pending] of pendingRef.current) {
        pending.reject(
          new HermesCommandError('connection_closed', 'WebSocket closed before the reply arrived', id),
        );
      }
      pendingRef.current.clear();
      if (disposedRef.current) return;

      // 1008 is a policy violation: the station closed the session. Do not
      // reconnect — surface the expiry so the app can clear audio and log out.
      if (event.code === 1008) {
        setSessionExpired(true);
        setState('disconnected');
        return;
      }

      setState('reconnecting');
      const delay = nextBackoffDelay(reconnectAttempt.current);
      reconnectAttempt.current += 1;
      reconnectTimeout.current = setTimeout(connect, delay);
    };

    ws.onerror = () => ws.close();

    wsRef.current = ws;
  }, [resubscribeAll]);

  useEffect(() => {
    disposedRef.current = false;
    connect();
    return () => {
      disposedRef.current = true;
      if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const subscribe = useCallback(
    (topic: string, handler: (event: WsTopicEvent) => void) => {
      const handlers = handlersRef.current;
      const isFirst = !handlers.has(topic) || handlers.get(topic)?.size === 0;
      if (!handlers.has(topic)) handlers.set(topic, new Set());
      handlers.get(topic)?.add(handler);

      if (isFirst) {
        sendJson({ type: 'subscribe', id: nextId(), topics: [topic] });
      }

      return () => {
        const set = handlers.get(topic);
        if (!set) return;
        set.delete(handler);
        if (set.size === 0) {
          handlers.delete(topic);
          sendJson({ type: 'unsubscribe', id: nextId(), topics: [topic] });
        }
      };
    },
    [sendJson, nextId],
  );

  const subscribeBinary = useCallback(
    (kind: number, handler: WsBinaryHandler) => {
      const handlers = binaryHandlersRef.current;
      if (!handlers.has(kind)) handlers.set(kind, new Set());
      handlers.get(kind)?.add(handler);

      return () => {
        const set = handlers.get(kind);
        if (!set) return;
        set.delete(handler);
        if (set.size === 0) handlers.delete(kind);
      };
    },
    [],
  );

  const sendCommand = useCallback(
    (cmd: string, args?: unknown) => {
      const id = nextId();
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return Promise.reject(
          new HermesCommandError('not_connected', 'WebSocket is not connected', id),
        );
      }
      return new Promise<unknown>((resolve, reject) => {
        pendingRef.current.set(id, { resolve, reject });
        ws.send(JSON.stringify({ type: 'cmd', id, cmd, args: args ?? {} }));
      });
    },
    [nextId],
  );

  const value = useMemo<WebSocketContextValue>(
    () => ({
      connectionState: state,
      connected: state === 'connected',
      hello,
      lastEvent,
      sessionExpired,
      subscribe,
      subscribeBinary,
      sendCommand,
    }),
    [state, hello, lastEvent, sessionExpired, subscribe, subscribeBinary, sendCommand],
  );

  return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
}

/** Exponential backoff (1s → 30s) with ±20% jitter, per ADR-002. */
function nextBackoffDelay(attempt: number): number {
  const base = Math.min(BACKOFF_BASE_MS * 2 ** attempt, BACKOFF_MAX_MS);
  const jitter = base * 0.2 * (Math.random() * 2 - 1); // ±20%
  return Math.max(0, Math.round(base + jitter));
}

/**
 * Parse the 12-byte little-endian binary header once. Returns null for frames
 * too short to carry a header.
 */
function parseBinaryFrame(buffer: ArrayBuffer): WsBinaryFrame | null {
  if (buffer.byteLength < BINARY_HEADER_BYTES) return null;
  const view = new DataView(buffer);
  return {
    kind: view.getUint8(0),
    version: view.getUint8(1),
    flags: view.getUint16(2, true),
    seq: view.getUint32(4, true),
    sampleRate: view.getUint32(8, true),
    payload: buffer.slice(BINARY_HEADER_BYTES),
  };
}