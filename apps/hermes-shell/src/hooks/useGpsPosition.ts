'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Gps, GpsEvent } from '@hermes/api';
import { useWebSocket } from '@hermes/shared-auth';

const POLL_INTERVAL_MS = 60_000;
const MOCK_STORAGE_KEY = 'hermes-mock-gps';

/**
 * useGpsPosition — the station's current position for the dashboard map card.
 *
 * Seeds from `GET /api/gps`, then follows the daemon's `gps` WebSocket topic
 * (`change: self`). Polls slowly as a fallback while the socket is down so the
 * card does not stay stale. Returns null until a position is available; the
 * card is hidden rather than showing an empty map.
 */
/**
 * Persist the dev preview flag so it survives the login redirect and later
 * reloads. Visit `/?mockGps=1` once to enable it; `/?mockGps=0` clears it.
 */
function persistMockFlag(): void {
  if (typeof window === 'undefined') return;
  const flag = new URLSearchParams(window.location.search).get('mockGps');
  if (flag !== '1' && flag !== '0') return;
  try {
    if (flag === '1') localStorage.setItem(MOCK_STORAGE_KEY, '1');
    else localStorage.removeItem(MOCK_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private/kiosk modes.
  }
}

function mockGpsRequested(): boolean {
  if (process.env.NEXT_PUBLIC_MOCK_GPS === 'true') return true;
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(MOCK_STORAGE_KEY) === '1';
  } catch {
    return new URLSearchParams(window.location.search).get('mockGps') === '1';
  }
}

export interface GpsPositionState {
  position: Gps | null;
  refresh: () => Promise<void>;
}

export function useGpsPosition(): GpsPositionState {
  const { subscribe, connected } = useWebSocket();
  const [gps, setGps] = useState<Gps | null>(null);
  const mountedRef = useRef(true);
  const mockRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const mock = mockGpsRequested();
      const res = await fetch(mock ? '/api/gps?mockGps=1' : '/api/gps');
      if (!res.ok) return;
      const next = (await res.json()) as Gps;
      if (mountedRef.current) setGps(next);
    } catch {
      // Keep the last known position; the card shows its timestamp.
    }
  }, []);

  useEffect(() => {
    persistMockFlag();
    // Mock mode is authoritative: a real `gps` snapshot must not replace the
    // fixture a second after the card appears.
    mockRef.current = mockGpsRequested();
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
    if (!connected || mockRef.current) return;

    return subscribe('gps', (event) => {
      const payload = event.data as GpsEvent | undefined;
      if (payload?.change !== 'self' || !payload.gps) return;
      if (mountedRef.current) setGps(payload.gps);
    });
  }, [connected, subscribe]);

  return { position: gps, refresh };
}
