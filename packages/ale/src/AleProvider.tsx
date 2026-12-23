'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react';
import type { AleEvent, AleState } from '@hermes/api';
import { useWebSocket, type WebSocketState } from '@hermes/shared-auth';
import { aleReducer, initialAleStore } from './aleReducer';
import { createAleCommands, type AleCommands } from './commands';

/**
 * The value `useAle()` returns: the live ALE state and event ring, the
 * connection/role, and the command actions (each resolves the new `AleState`
 * and rejects with an {@link AleCommandError}).
 */
export interface AleContextValue {
  connectionState: WebSocketState;
  /** Role from the station's `hello` frame, or null before it arrives. */
  role: string | null;
  state: AleState | null;
  /** The event ring, oldest first. */
  events: AleEvent[];
  /** Re-subscribe for a fresh snapshot. */
  refresh: () => void;
  start: AleCommands['start'];
  stop: AleCommands['stop'];
  call: AleCommands['call'];
  accept: AleCommands['accept'];
  reject: AleCommands['reject'];
  terminate: AleCommands['terminate'];
  sound: AleCommands['sound'];
}

const AleContext = createContext<AleContextValue | null>(null);

/**
 * AleProvider — subscribes to `ale.state` and `ale.events` and exposes the ALE
 * command actions (WebSocket-first, REST fallback).
 *
 * Must be rendered inside `<WebSocketProvider>` (and, in the shell, inside
 * `<AuthProvider>`). `base` overrides the mounted REST proxy path.
 */
export function AleProvider({ children, base }: { children: ReactNode; base?: string }) {
  const { connectionState, hello, subscribe, sendCommand } = useWebSocket();
  const [store, dispatch] = useReducer(aleReducer, initialAleStore);

  // A resync token change tears down and re-creates the topic subscriptions,
  // which asks the station for a fresh snapshot after a sequence gap.
  useEffect(() => {
    const unsubState = subscribe('ale.state', (event) => dispatch({ type: 'state', event }));
    const unsubEvents = subscribe('ale.events', (event) => dispatch({ type: 'event', event }));
    return () => {
      unsubState();
      unsubEvents();
    };
  }, [subscribe, store.resyncToken]);

  // On disconnect the event ring is stale (radiod restarts its id sequence at
  // 1 on (re)start, and an empty history sends no snapshot event), so clear it.
  useEffect(() => {
    if (connectionState === 'reconnecting' || connectionState === 'disconnected') {
      dispatch({ type: 'disconnect' });
    }
  }, [connectionState]);

  const refresh = useCallback(() => dispatch({ type: 'resync' }), []);

  const commands = useMemo(() => createAleCommands(sendCommand, base), [sendCommand, base]);

  const value = useMemo<AleContextValue>(
    () => ({
      connectionState,
      role: hello?.role ?? null,
      state: store.state,
      events: store.events,
      refresh,
      start: commands.start,
      stop: commands.stop,
      call: commands.call,
      accept: commands.accept,
      reject: commands.reject,
      terminate: commands.terminate,
      sound: commands.sound,
    }),
    [connectionState, hello?.role, store.state, store.events, refresh, commands],
  );

  return <AleContext.Provider value={value}>{children}</AleContext.Provider>;
}

/** useAle — consumes the AleContext. */
export function useAle(): AleContextValue {
  const context = useContext(AleContext);
  if (!context) throw new Error('useAle must be used within <AleProvider>');
  return context;
}
