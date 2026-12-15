'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RigValues } from '@hermes/api';
import type { WebSocketState, WsTopicEvent } from '@hermes/shared-auth';
import {
  buildControls,
  mergeRigValues,
  seedNames,
  RIG_CONTROL_SEED,
  type RigControl,
  type RigControlSeed,
} from '@/lib/rigControls';

/** The daemon caps `rig.watch` at 32 names (controls.go `maxNames`). */
export const RIG_WATCH_MAX = 32;
/** Coalesce slider/stepper changes to at most one `rig.set` per this window. */
const SET_COALESCE_MS = 100;

export interface UseRigControlsOptions {
  /** `sendCommand` from `useRadio`, used for `rig.get`/`rig.set`/`rig.watch`. */
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  /** `subscribe` from `useWebSocket`, used for the `radio.rig` topic. */
  subscribe: (topic: string, handler: (event: WsTopicEvent) => void) => () => void;
  connectionState: WebSocketState;
  /** False for readonly users or before the station link is up. */
  enabled?: boolean;
  /** Override the candidate vocabulary (tests). */
  seed?: readonly RigControlSeed[];
}

export interface UseRigControlsResult {
  /** Controls present on the rig, core first, with live values. */
  controls: RigControl[];
  loading: boolean;
  /** True when the rig reported no controls (or discovery found none). */
  unsupported: boolean;
  error: string | null;
  /** Optimistically set a control; the real `rig.set` is coalesced. */
  set: (name: string, value: number | boolean) => void;
  /** Flush a pending value now (slider release). */
  commit: (name: string) => void;
  clearError: () => void;
}

function isRigValues(data: unknown): data is RigValues {
  return typeof data === 'object' && data !== null;
}

/**
 * useRigControls — discovers, watches and sets the rig's controls using the
 * daemon surface that exists today (`rig.get`/`rig.set`/`rig.watch` and the
 * `radio.rig` topic).
 *
 * The daemon has no `rig.controls` capability command yet, so discovery probes
 * the seed vocabulary one name at a time with `rig.get`; a control the rig
 * does not report stays absent. The discovered union is then `rig.watch`ed
 * (≤ 32 names) and its live values stream in over `radio.rig`. `set` is
 * optimistic and coalesced to ≤ 10 `rig.set`s per second, with a final value
 * flushed on `commit`; a failed set reverts to the confirmed value.
 */
export function useRigControls({
  send,
  subscribe,
  connectionState,
  enabled = true,
  seed = RIG_CONTROL_SEED,
}: UseRigControlsOptions): UseRigControlsResult {
  const [confirmed, setConfirmed] = useState<RigValues | null>(null);
  const [pending, setPending] = useState<Record<string, number | boolean>>({});
  const [loading, setLoading] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `pendingRef` is the source of truth for pending overrides, updated
  // synchronously (mirroring usePtt's ref pattern) so `set` → `commit` in the
  // same tick sees the value.
  const pendingRef = useRef<Record<string, number | boolean>>({});
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const clearPending = useCallback((name: string) => {
    const next = { ...pendingRef.current };
    delete next[name];
    pendingRef.current = next;
    setPending(next);
  }, []);

  const flush = useCallback(
    async (name: string) => {
      timersRef.current.delete(name);
      const value = pendingRef.current[name];
      if (value === undefined) return;
      try {
        const reply = (await send('rig.set', { name, value })) as RigValues;
        setConfirmed((prev) => mergeRigValues(prev, reply));
        // Only clear the optimistic override if no newer value was queued while
        // this `rig.set` was in flight; otherwise the newer value still needs
        // to be flushed by its own timer/commit.
        if (pendingRef.current[name] === value) clearPending(name);
      } catch (e) {
        const err = e as { code?: string; message?: string };
        if (pendingRef.current[name] === value) {
          clearPending(name);
          setError(err.message ?? 'Could not set the control.');
        }
      }
    },
    [clearPending, send],
  );

  const set = useCallback(
    (name: string, value: number | boolean) => {
      if (!enabled) return;
      setError(null);
      pendingRef.current = { ...pendingRef.current, [name]: value };
      setPending(pendingRef.current);

      const existing = timersRef.current.get(name);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => void flush(name), SET_COALESCE_MS);
      timersRef.current.set(name, timer);
    },
    [enabled, flush],
  );

  const commit = useCallback(
    (name: string) => {
      const timer = timersRef.current.get(name);
      if (timer) {
        clearTimeout(timer);
        timersRef.current.delete(name);
      }
      if (pendingRef.current[name] !== undefined) void flush(name);
    },
    [flush],
  );

  const clearError = useCallback(() => setError(null), []);

  // Discover the controls, start the watch, then stream live values. The
  // `radio.rig` subscription is established only after `rig.watch` succeeds so
  // an empty pre-watch snapshot never wipes the probe results. Deferred out of
  // the effect body (mirroring usePtt/useRadioAudio) to avoid a synchronous
  // `setState` on mount.
  useEffect(() => {
    if (connectionState !== 'connected' || !enabled) {
      queueMicrotask(() => setLoading(false));
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    async function discover() {
      setLoading(true);
      setUnsupported(false);
      setError(null);

      const names = seedNames(seed);
      const results = await Promise.allSettled(
        names.map((name) => send('rig.get', { names: [name] })),
      );
      if (cancelled) return;

      let values: RigValues | null = null;
      const found: string[] = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          values = mergeRigValues(values, result.value as RigValues);
          found.push(names[index]);
        }
      });

      if (found.length === 0) {
        setUnsupported(true);
        setConfirmed(null);
        setLoading(false);
        return;
      }

      setConfirmed(values);
      setLoading(false);

      try {
        await send('rig.watch', { names: found.slice(0, RIG_WATCH_MAX) });
      } catch {
        // The probe snapshot still serves; watch just won't stream updates.
      }
      if (cancelled) return;

      unsubscribe = subscribe('radio.rig', (event) => {
        if (!isRigValues(event.data)) return;
        const data = event.data as RigValues;
        // Snapshots replace the watched state; partial events carry only the
        // changed buckets and must be merged so they don't drop the others.
        setConfirmed((prev) => (event.snapshot ? data : mergeRigValues(prev, data)));
      });
    }

    queueMicrotask(() => void discover());

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [connectionState, enabled, send, subscribe, seed]);

  // Clear pending coalesce timers on unmount.
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const controls = useMemo(() => {
    const base = buildControls(confirmed, seed);
    return base.map((control) =>
      pending[control.name] !== undefined
        ? { ...control, value: pending[control.name] }
        : control,
    );
  }, [confirmed, pending, seed]);

  return { controls, loading, unsupported, error, set, commit, clearError };
}
