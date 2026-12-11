'use client';

import { useContext, createContext } from 'react';

/**
 * A single topic event pushed by the station (`hermes.v1` `event` frame):
 * `{ type: "event", topic, seq, ts, snapshot, data }`.
 */
export interface WsTopicEvent {
  topic: string;
  seq: number;
  ts: string;
  snapshot: boolean;
  data: unknown;
}

/**
 * The `hello` frame the station sends immediately after the WebSocket upgrade.
 */
export interface WsHello {
  protocol: string;
  service: string;
  version: string;
  role: string;
  user?: unknown;
  locale?: string;
  topics?: string[];
  commands?: string[];
  limits?: Record<string, unknown>;
}

/**
 * A binary frame pushed by the station (daemon `API-WS-REFERENCE.md`):
 * a 12-byte little-endian header followed by an opaque payload.
 *
 * `let view = new DataView(buffer)`:
 *   u8 kind, u8 version, u16 flags, u32 seq, u32 sample_rate.
 */
export interface WsBinaryFrame {
  /** Frame kind: 3 = spectrum RX, 4 = spectrum TX. */
  kind: number;
  /** Protocol version (currently 1). */
  version: number;
  flags: number;
  seq: number;
  sampleRate: number;
  /** Bytes after the 12-byte header (e.g. the spectrum bins). */
  payload: ArrayBuffer;
}

export type WsBinaryHandler = (frame: WsBinaryFrame) => void;

/**
 * Error raised when a `hermes.v1` command fails.
 *
 * Preserves the daemon's machine-readable `code` (`no_ptt`, `busy`,
 * `rate_limited`, `tx_timeout`, `not_supported`, ...), the human message and
 * the command id so the UI can choose the right recovery. It extends `Error`,
 * so existing callers that only check `instanceof Error` keep working.
 *
 * Two codes are produced client-side: `connection_closed` when the socket drops
 * before the reply arrives, and `not_connected` when the command is sent with
 * no open socket.
 */
export class HermesCommandError extends Error {
  readonly code: string;
  readonly commandId: string;

  constructor(code: string, message: string, commandId: string) {
    super(message);
    this.name = 'HermesCommandError';
    this.code = code;
    this.commandId = commandId;
  }
}

export type WebSocketState = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

export interface WebSocketContextValue {
  /** ADR-002 4-state machine. */
  connectionState: WebSocketState;
  /** Derived boolean for backward-compatible consumers. */
  connected: boolean;
  /** The station's `hello` frame, once received. */
  hello: WsHello | null;
  lastEvent: WsTopicEvent | null;
  /**
   * True when the station closed the socket with 1008 (session expiry). The
   * provider does not reconnect; the app should clear audio and route to login.
   */
  sessionExpired: boolean;
  /**
   * Subscribe to one topic. Sends a `subscribe` frame to the station for the
   * first subscriber and an `unsubscribe` frame when the last subscriber is
   * removed. The handler receives the topic's `event` data envelope.
   */
  subscribe: (topic: string, handler: (event: WsTopicEvent) => void) => () => void;
  /**
   * Subscribe to binary frames of one `kind` (3 = RX spectrum, 4 = TX
   * spectrum). The 12-byte header is parsed once; `payload` holds the rest.
   * Binary frames are dropped without parsing when no handler is registered.
   * Returns an unsubscribe function.
   */
  subscribeBinary: (kind: number, handler: WsBinaryHandler) => () => void;
  /**
   * Run a `hermes.v1` command and resolve with the reply's `data`. Rejects if
   * the station answers `ok: false` (with the reply's error message) or if the
   * socket is not connected.
   */
  sendCommand: (cmd: string, args?: unknown) => Promise<unknown>;
}

export const WebSocketContext = createContext<WebSocketContextValue | null>(null);

/**
 * useWebSocket — consumes the WebSocket context.
 *
 * During server-side rendering (build time), returns a stub value
 * since no WebSocket connection exists on the server.
 *
 * @throws if used outside WebSocketProvider at runtime (client-side)
 */
export function useWebSocket(): WebSocketContextValue {
  const ctx = useContext(WebSocketContext);

  // Server-side rendering — return stub
  if (typeof window === 'undefined') {
    return {
      connectionState: 'disconnected',
      connected: false,
      hello: null,
      lastEvent: null,
      sessionExpired: false,
      subscribe: () => () => {},
      subscribeBinary: () => () => {},
      sendCommand: async () => undefined,
    };
  }

  if (!ctx) {
    throw new Error('useWebSocket must be used within <WebSocketProvider>');
  }

  return ctx;
}