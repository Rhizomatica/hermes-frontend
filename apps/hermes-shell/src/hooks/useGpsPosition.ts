'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Gps, GpsEvent } from '@hermes/api';
import { useWebSocket } from '@hermes/shared-auth';

const POLL_INTERVAL_MS = 60_000;

/**
 * useGpsPosition — the station's current position for the dashboard map card.
 *
 * Seeds from `GET /api/gps`, then follows the daemon's `gps` WebSocket topic
 * (`change: self`). Polls slowly as a fallback while the socket is down so the
 * card does not stay stale. Returns null until a position is available; the
 * card is hidden rather than showing an empty map.
 */
export function useGpsPosition(): Gps | null {
  const { subscribe, connected } = useWebSocket();
  const [gps, setGps] = useState<Gps | null>(null);
  const mountedRef = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const mock =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('mockGps') === '1';
      const res = await fetch(mock ? '/api/gps?mockGps=1' : '/api/gps');
      if (!res.ok) return;
      const next = (await res.json()) as Gps;
      if (mountedRef.current) setGps(next);
    } catch {
      // Keep the last known position; the card shows its timestamp.
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    // Defer the first fetch so the effect does not synchronously set state.
    const initial = setTimeout(() => void refresh(), 0);
    const interval = setInterval(() => void refresh(), POLL_INTERVAL_MS);
    return () => {
      mountedRef.current = false;
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [refresh]);

  useEffect(() => {
    if (!connected) return;

    return subscribe('gps', (event) => {
      const payload = event.data as GpsEvent | undefined;
      if (payload?.change !== 'self' || !payload.gps) return;
      if (mountedRef.current) setGps(payload.gps);
    });
  }, [connected, subscribe]);

  return gps;
}
