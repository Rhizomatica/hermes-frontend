'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { RadioState } from '@hermes/api';

interface UseTuneOptions {
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  state: RadioState | null;
  disabled?: boolean;
}

interface Tune {
  target: number;
  sending: boolean;
  timeout?: ReturnType<typeof setTimeout>;
}

// radio.set replies and radio.state updates arrive independently. Keep one
// command in flight and accumulate every wheel/key step on the local target.
export function useTune({ send, state, disabled = false }: UseTuneOptions) {
  const profile = state?.active_profile;
  const confirmed = state?.frequency_hz ?? null;
  const blocked = disabled || !state || state.tx;
  const latest = useRef(confirmed);
  const current = useRef<Tune | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finish = useCallback(() => {
    clearTimeout(current.current?.timeout);
    current.current = null;
    setPending(null);
  }, []);

  // Never replay queued tuning across a disconnect, TX or profile change.
  useLayoutEffect(() => {
    return () => {
      finish();
      setError(null);
    };
  }, [profile, blocked, finish]);

  useLayoutEffect(() => {
    latest.current = confirmed;
    const tune = current.current;
    if (tune && !tune.sending && confirmed === tune.target) finish();
  }, [confirmed, finish]);

  const setFrequency = useCallback(
    async (hz: number) => {
      const target = Math.max(0, Math.round(hz));
      const active = current.current;
      if (blocked || target === (active?.target ?? latest.current)) return;

      setError(null);
      setPending(target);
      if (active?.sending) {
        active.target = target;
        return;
      }

      clearTimeout(active?.timeout);
      const tune: Tune = { target, sending: true };
      current.current = tune;
      for (;;) {
        const requested = tune.target;
        try {
          await send('radio.set', { frequency_hz: requested });
        } catch (e) {
          if (current.current !== tune) return;
          if (requested !== tune.target) continue;
          finish();
          setError((e as Error).message);
          return;
        }
        if (current.current !== tune) return;
        if (requested === tune.target) break;
      }
      tune.sending = false;
      if (latest.current === tune.target) finish();
      // A rig may round a dial setting or another operator may retune.
      // Bound the wait for the final state event in either case.
      else tune.timeout = setTimeout(finish, 1500);
    },
    [blocked, finish, send],
  );

  const step = useCallback(
    (deltaHz: number) => {
      const base = current.current?.target ?? latest.current;
      if (base != null) void setFrequency(base + deltaHz);
    },
    [setFrequency],
  );

  return {
    frequency: pending ?? confirmed,
    error,
    setFrequency,
    step,
    clearError: () => setError(null),
  };
}
