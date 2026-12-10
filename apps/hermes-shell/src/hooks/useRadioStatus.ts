'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useWebSocket } from '@hermes/shared-auth';
import type { RadioState, RadioStatus } from '@hermes/api';

const POLL_INTERVAL_MS = 30_000;

function toStatus(data: Partial<RadioState>): RadioStatus {
  return {
    tx: typeof data.tx === 'boolean' ? data.tx : null,
    frequency: typeof data.frequency_hz === 'number' ? data.frequency_hz : null,
    mode: typeof data.mode === 'string' ? data.mode : null,
    power: typeof data.power === 'number' ? data.power : null,
  };
}

/**
 * useRadioStatus — the transceiver fields the shell dashboard shows:
 * TX/RX, operating frequency, mode and power.
 *
 * Seeds from `GET /api/radio/state` (the daemon's `GET /api/v2/radio`), then
 * follows the `radio.state` WebSocket topic. Polls the REST endpoint while the
 * socket is down so the dashboard does not sit on "N/A" when only the realtime
 * transport is unavailable.
 *
 * @example
 * const radio = useRadioStatus();
 * // radio.frequency === 7080000 | null
 */
export function useRadioStatus(): RadioStatus | null {
  const { subscribe, connected } = useWebSocket();
  const [status, setStatus] = useState<RadioStatus | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/radio/state');
      if (!res.ok) return;
      const data = (await res.json()) as RadioState;
      if (mountedRef.current) setStatus(toStatus(data));
    } catch {
      // Keep the last known reading; the UI shows its own fallback.
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    // Defer the first fetch so the effect does not synchronously set state.
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  useEffect(() => {
    if (connected) return;
    const id = setInterval(() => void load(), POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [connected, load]);

  useEffect(() => {
    if (!connected) return;

    return subscribe('radio.state', (event) => {
      const payload = (event.data ?? {}) as Record<string, unknown>;
      if (mountedRef.current) setStatus(toStatus(payload));
    });
  }, [connected, subscribe]);

  return status;
}
