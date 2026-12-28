import type { AleCallArgs, AleSoundArgs, AleState, Problem } from '@hermes/api';
import { HermesCommandError } from '@hermes/shared-auth';

/**
 * A normalized ALE command error.
 *
 * Wraps the daemon's `hermes.v1` command errors (`HermesCommandError`, with a
 * stable string `code` such as `busy`) and the REST proxy's RFC 9457 `Problem`
 * (also carrying a `code` plus an HTTP `status`) into one shape the UI can act
 * on.
 */
export class AleCommandError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(code: string, message: string, status?: number) {
    super(message);
    this.name = 'AleCommandError';
    this.code = code;
    this.status = status;
  }
}

/** The transport an ALE command uses: the WebSocket `sendCommand`. */
export type AleSend = (cmd: string, args?: unknown) => Promise<unknown>;

/** The base path of the mounted REST proxy, used only as a WS fallback. */
const DEFAULT_BASE = '/api/ale';

/**
 * The `hermes.v1` command name and REST proxy sub-path for each ALE operation.
 */
interface AleOperation {
  ws: string;
  rest: string;
}

const OPERATIONS: Record<string, AleOperation> = {
  start: { ws: 'ale.start', rest: 'start' },
  stop: { ws: 'ale.stop', rest: 'stop' },
  call: { ws: 'ale.call', rest: 'call' },
  accept: { ws: 'ale.accept', rest: 'accept' },
  reject: { ws: 'ale.reject', rest: 'reject' },
  terminate: { ws: 'ale.terminate', rest: 'terminate' },
  sound: { ws: 'ale.sound', rest: 'sound' },
};

function isProblem(value: unknown): value is Problem {
  return typeof value === 'object' && value !== null && 'code' in value;
}

/**
 * Run one ALE command over the WebSocket, falling back to the REST proxy when
 * the socket is not connected. Resolves with the `AleState` the daemon replies
 * and rejects with a normalized {@link AleCommandError}.
 */
async function run(
  send: AleSend,
  operation: keyof typeof OPERATIONS,
  args: unknown,
  base: string,
): Promise<AleState> {
  const { ws, rest } = OPERATIONS[operation];

  try {
    const data = await send(ws, args);
    return data as AleState;
  } catch (error) {
    // The legacy REST proxy cannot carry a call ID. Never retry a guarded
    // action against whichever call happens to be current after reconnect.
    const guarded = args && typeof args === 'object' && 'call_id' in args;
    if (!guarded && error instanceof HermesCommandError && error.code === 'not_connected') {
      return restFallback(rest, args, base);
    }
    if (error instanceof HermesCommandError) {
      throw new AleCommandError(error.code, error.message);
    }
    throw error;
  }
}

async function restFallback(rest: string, args: unknown, base: string): Promise<AleState> {
  const res = await fetch(`${base}/${rest}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });

  const data: unknown = await res.json();
  if (!res.ok) {
    if (isProblem(data)) {
      throw new AleCommandError(
        data.code,
        data.detail ?? data.title ?? 'ALE command failed',
        res.status,
      );
    }
    throw new AleCommandError('unknown', 'ALE command failed', res.status);
  }
  return data as AleState;
}

/** The typed ALE command surface exposed by `useAle`. */
export interface AleCommands {
  start(mode: 'listen' | 'scan'): Promise<AleState>;
  stop(): Promise<AleState>;
  call(args: AleCallArgs): Promise<AleState>;
  accept(id?: string): Promise<AleState>;
  reject(id?: string): Promise<AleState>;
  terminate(id?: string): Promise<AleState>;
  sound(args?: AleSoundArgs): Promise<AleState>;
}

/**
 * Build the ALE command actions from a `sendCommand` transport.
 *
 * @param send the WebSocket `sendCommand` (from `useWebSocket`)
 * @param base the mounted REST proxy base path (default `/api/ale`)
 */
export function createAleCommands(send: AleSend, base: string = DEFAULT_BASE): AleCommands {
  return {
    start: (mode) => run(send, 'start', { mode }, base),
    stop: () => run(send, 'stop', {}, base),
    call: (args) => run(send, 'call', args, base),
    accept: (id) => run(send, 'accept', id ? { call_id: id } : {}, base),
    reject: (id) => run(send, 'reject', id ? { call_id: id } : {}, base),
    terminate: (id) => run(send, 'terminate', id ? { call_id: id } : {}, base),
    sound: (args) => run(send, 'sound', args ?? {}, base),
  };
}
