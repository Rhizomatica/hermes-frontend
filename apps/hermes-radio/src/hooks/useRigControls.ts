'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RigControlInfo, RigValues } from '@hermes/api';
import type { WebSocketState, WsTopicEvent } from '@hermes/shared-auth';
import {
  applyRigValues,
  controlsFromCapabilities,
  mergeRigValues,
  readRigValue,
  readableNames,
  type RigControl,
} from '@/lib/rigControls';

/** Cap on the controls this client watches and reads in one `rig.get`. */
export const RIG_WATCH_MAX = 32;
/** Coalesce slider/stepper changes to at most one `rig.set` per this window. */
const SET_COALESCE_MS = 100;
const OVERFLOW_REFRESH_MS = 15000;

export interface UseRigControlsOptions {
  /** `sendCommand` from `useRadio`, used for `rig.*` commands. */
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  /** `subscribe` from `useWebSocket`, used for the `radio.rig` topic. */
  subscribe: (topic: string, handler: (event: WsTopicEvent) => void) => () => void;
  connectionState: WebSocketState;
  /** False for readonly users or before the station link is up. */
  enabled?: boolean;
}

export interface UseRigControlsResult {
  /** Controls present on the rig, in capability order, with live values. */
  controls: RigControl[];
  loading: boolean;
  /** True when the rig reported no controls (or the daemon lacks `rig.controls`). */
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
 * useRigControls — discovers the rig's controls from `rig.controls`, reads
 * their initial values, then watches and sets them.
 *
 * Discovery is capability-driven: `rig.controls` returns every control the
 * rig has (name, kind, type, get/set, range). The readable names are then
 * read in batches. The first 32 successful reads are watched on `radio.rig`.
 * `set` is optimistic and coalesced to ≤ 10 `rig.set`s per second, with a
 * final value flushed on `commit`; a failed set reverts to the confirmed
 * value.
 */
export function useRigControls({
  send,
  subscribe,
  connectionState,
  enabled = true,
}: UseRigControlsOptions): UseRigControlsResult {
  const [model, setModel] = useState<RigControl[]>([]);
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

  const generation = useRef(0);

  const clearPending = useCallback((name: string) => {
    const next = { ...pendingRef.current };
    delete next[name];
    pendingRef.current = next;
    setPending(next);
  }, []);

  const flush = useCallback(
    async (name: string) => {
      timersRef.current.delete(name);
      const session = generation.current;
      const value = pendingRef.current[name];
      if (value === undefined) return;
      try {
        const reply = (await send('rig.set', { name, value })) as RigValues;
        if (session !== generation.current) return;
        setConfirmed((prev) => mergeRigValues(prev, reply));
        // Only clear the optimistic override if no newer value was queued while
        // this `rig.set` was in flight; otherwise the newer value still needs
        // to be flushed by its own timer/commit.
        if (pendingRef.current[name] === value) clearPending(name);
      } catch (e) {
        if (session !== generation.current) return;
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
      const control = model.find((c) => c.name === name);
      if (!enabled || connectionState !== 'connected' || !control?.settable) return;
      if ((control.kind === 'func') !== (typeof value === 'boolean')) return;
      setError(null);
      pendingRef.current = { ...pendingRef.current, [name]: value };
      setPending(pendingRef.current);

      const existing = timersRef.current.get(name);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => void flush(name), SET_COALESCE_MS);
      timersRef.current.set(name, timer);
    },
    [connectionState, enabled, flush, model],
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

  // Discover the controls from `rig.controls`, read initial values, start the
  // watch, then stream live values over `radio.rig`. Deferred out of the
  // effect body (mirroring usePtt/useRadioAudio) to avoid a synchronous
  // `setState` on mount.
  useEffect(() => {
    let cancelled = false;
    const session = generation.current;
    const timers = timersRef.current;
    let refresh: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: (() => void) | null = null;

    async function discover() {
      if (cancelled) return;
      setModel([]);
      setConfirmed(null);
      setPending({});
      setLoading(true);
      setUnsupported(false);
      setError(null);

      let infos: RigControlInfo[];
      try {
        const reply = (await send('rig.controls', {})) as { controls?: RigControlInfo[] };
        infos = Array.isArray(reply?.controls) ? reply.controls : [];
      } catch {
        // The daemon predates `rig.controls` (or rejected it); nothing to show.
        if (cancelled) return;
        setUnsupported(true);
        setModel([]);
        setConfirmed(null);
        setLoading(false);
        return;
      }

      const controls = controlsFromCapabilities(infos);
      if (cancelled) return;
      setModel(controls);

      if (controls.length === 0) {
        setUnsupported(true);
        setConfirmed(null);
        setLoading(false);
        return;
      }

      const names = readableNames(infos);
      let values: RigValues = {};

      // Older daemons fail an entire batch on a single CAT error. Split only
      // failing batches, and keep unavailable names out of the live watch.
      async function read(batch: string[]): Promise<RigValues> {
        if (cancelled || !batch.length) return {};
        try {
          const result = await send('rig.get', { names: batch });
          return isRigValues(result) ? result : {};
        } catch {
          if (batch.length < 2 || cancelled) return {};
          const mid = Math.floor(batch.length / 2);
          const left = await read(batch.slice(0, mid));
          return mergeRigValues(left, await read(batch.slice(mid)));
        }
      }

      for (let i = 0; i < names.length && !cancelled; i += RIG_WATCH_MAX) {
        values = mergeRigValues(values, await read(names.slice(i, i + RIG_WATCH_MAX)));
      }
      if (cancelled) return;
      setConfirmed(values);
      setLoading(false);

      // Each connection has one watch. Replacing it with the next batch
      // would silently stop the first one. Refresh overflow separately.
      const watched = names.filter((name) => readRigValue(values, name)).slice(0, RIG_WATCH_MAX);
      if (watched.length) {
        try {
          await send('rig.watch', { names: watched });
        } catch {
          watched.length = 0;
        }
      }
      if (cancelled) return;
      const overflow = names.filter((name) => !watched.includes(name));
      async function refreshOverflow() {
        for (let i = 0; i < overflow.length && !cancelled; i += RIG_WATCH_MAX) {
          const batch = overflow.slice(i, i + RIG_WATCH_MAX);
          const fresh = await read(batch);
          if (cancelled) return;
          setConfirmed((prev) => {
            const next = mergeRigValues(prev, null);
            for (const name of batch) {
              delete next.levels?.[name];
              delete next.funcs?.[name];
              delete next.parms?.[name];
            }
            return mergeRigValues(next, fresh);
          });
        }
        if (!cancelled) refresh = setTimeout(refreshOverflow, OVERFLOW_REFRESH_MS);
      }
      if (overflow.length) refresh = setTimeout(refreshOverflow, OVERFLOW_REFRESH_MS);

      unsubscribe = subscribe('radio.rig', (event) => {
        if (!isRigValues(event.data)) return;
        // Always merge. A snapshot is the watch's whole state, but it can
        // arrive empty — the watch's first CAT read is still in flight right
        // after `rig.get` populated the values — so replacing would wipe
        // them. Merging keeps the known values and later diff events update
        // them; the control list itself comes from `rig.controls`, so stale
        // value buckets can never resurrect a removed control.
        setConfirmed((prev) => mergeRigValues(prev, event.data as RigValues));
      });
    }

    if (connectionState === 'connected' && enabled) {
      queueMicrotask(() => void discover());
    } else {
      queueMicrotask(() => {
        if (cancelled) return;
        setModel([]);
        setConfirmed(null);
        setPending({});
        setLoading(false);
      });
    }

    return () => {
      cancelled = true;
      generation.current = session + 1;
      pendingRef.current = {};
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      clearTimeout(refresh);
      unsubscribe?.();
    };
  }, [connectionState, enabled, send, subscribe]);

  const controls = useMemo(() => {
    return applyRigValues(model, confirmed).map((control) =>
      pending[control.name] !== undefined
        ? { ...control, value: pending[control.name] }
        : control,
    );
  }, [model, confirmed, pending]);

  return { controls, loading, unsupported, error, set, commit, clearError };
}
