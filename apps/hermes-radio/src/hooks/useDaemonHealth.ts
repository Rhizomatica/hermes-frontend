'use client';

import { useEffect, useState } from 'react';

/**
 * useDaemonHealth — probes the station API once through the app's
 * `/api/radio/health` proxy so the operating page can show whether the daemon
 * is reachable and serving the Go API.
 *
 * @example
 * const { state } = useDaemonHealth();
 * // state === 'ok' | 'error' | 'loading'
 */
export type DaemonHealthState = 'loading' | 'ok' | 'error';

export function useDaemonHealth(): DaemonHealthState {
  const [state, setState] = useState<DaemonHealthState>('loading');

  useEffect(() => {
    let cancelled = false;

    async function probe() {
      try {
        const res = await fetch('/api/radio/health');
        if (!cancelled) setState(res.ok ? 'ok' : 'error');
      } catch {
        if (!cancelled) setState('error');
      }
    }

    probe();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
