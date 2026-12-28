'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import type { RadioProfile, RadioSettings, RadioState } from '@hermes/api';
import { useWebSocket, type WebSocketState } from '@hermes/shared-auth';
import { initialRadioStore, radioReducer } from './radioReducer';

export interface RadioContextValue {
  connectionState: WebSocketState;
  /** Role from the station's `hello` frame, or null before it arrives. */
  role: string | null;
  state: RadioState | null;
  profiles: RadioProfile[];
  settings: RadioSettings | null;
  loading: boolean;
  error: string | null;
  /** Re-subscribe for a fresh snapshot and refetch profiles/settings. */
  refresh: () => void;
  /** Run a `hermes.v1` command; rejects with `HermesCommandError`. */
  send: (cmd: string, args?: unknown) => Promise<unknown>;
}

const RadioContext = createContext<RadioContextValue | null>(null);

/**
 * RadioProvider — subscribes to `radio.state` and loads the profiles and
 * settings over the app's REST proxies. State stays app-local (no Redux).
 *
 * Must be rendered inside `<WebSocketProvider>` and `<AuthProvider>`.
 */
export function RadioProvider({ children }: { children: ReactNode }) {
  const { connectionState, hello, subscribe, sendCommand } = useWebSocket();
  const [store, dispatch] = useReducer(radioReducer, initialRadioStore);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // A resync token change tears down and re-creates the topic subscription,
  // which asks the station for a fresh snapshot after a sequence gap.
  useEffect(() => {
    const unsubscribe = subscribe('radio.state', (event) => {
      dispatch({ type: 'state', event });
    });
    return unsubscribe;
  }, [subscribe, store.resyncToken]);

  useEffect(() => {
    if (connectionState !== 'connected') {
      dispatch({ type: 'disconnect' });
      return;
    }
    let cancelled = false;

    async function load() {
      try {
        const [profilesRes, settingsRes] = await Promise.all([
          fetch('/api/radio/profiles'),
          fetch('/api/radio/settings'),
        ]);

        if (cancelled) return;
        setError(null);

        if (profilesRes.ok) {
          const body = (await profilesRes.json()) as
            | RadioProfile[]
            | { data?: RadioProfile[] };
          const profiles = Array.isArray(body) ? body : (body.data ?? []);
          dispatch({ type: 'profiles', profiles });
        }

        if (settingsRes.ok) {
          dispatch({ type: 'settings', settings: (await settingsRes.json()) as RadioSettings });
        }

        if (!profilesRes.ok || !settingsRes.ok) {
          setError('Could not load the radio profiles or settings.');
        }
      } catch {
        if (!cancelled) setError('Could not reach the station API.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [connectionState, store.resyncToken]);

  const refresh = useCallback(() => dispatch({ type: 'resync' }), []);

  const value = useMemo<RadioContextValue>(
    () => ({
      connectionState,
      role: hello?.role ?? null,
      state: store.state,
      profiles: store.profiles,
      settings: store.settings,
      loading,
      error,
      refresh,
      send: sendCommand,
    }),
    [
      connectionState,
      hello?.role,
      store.state,
      store.profiles,
      store.settings,
      loading,
      error,
      refresh,
      sendCommand,
    ],
  );

  return <RadioContext.Provider value={value}>{children}</RadioContext.Provider>;
}

/** useRadio — consumes the RadioContext. */
export function useRadio(): RadioContextValue {
  const context = useContext(RadioContext);
  if (!context) throw new Error('useRadio must be used within <RadioProvider>');
  return context;
}
