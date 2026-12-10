'use client';

import { useCallback, useState } from 'react';
import type { RadioState } from '@hermes/api';

interface UseTuneOptions {
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  state: RadioState | null;
}

interface PendingTune {
  target: number;
  /** Confirmed frequency when the command was sent. */
  base: number | null;
}

/**
 * useTune — frequency editing with an optimistic value.
 *
 * The dial shows the pending frequency only while `radio.state` still reports
 * the frequency the command was based on. As soon as the station reports a
 * different value, the confirmed value wins. A failed command reverts and
 * surfaces the error.
 */
export function useTune({ send, state }: UseTuneOptions) {
  const [pending, setPending] = useState<PendingTune | null>(null);
  const [error, setError] = useState<string | null>(null);

  const confirmed = state?.frequency_hz ?? null;
  const frequency = pending !== null && confirmed === pending.base ? pending.target : confirmed;

  const setFrequency = useCallback(
    async (hz: number) => {
      const target = Math.max(0, Math.round(hz));
      if (target === frequency) return;

      setError(null);
      setPending({ target, base: confirmed });

      try {
        await send('radio.set', { frequency_hz: target });
      } catch (e) {
        setPending(null);
        setError((e as Error).message);
      }
    },
    [confirmed, frequency, send],
  );

  const step = useCallback(
    (deltaHz: number) => {
      if (frequency == null) return;
      void setFrequency(frequency + deltaHz);
    },
    [frequency, setFrequency],
  );

  return {
    frequency,
    error,
    setFrequency,
    step,
    clearError: () => setError(null),
  };
}
