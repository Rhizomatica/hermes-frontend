'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RigControlInfo, RigValues } from '@hermes/api';
import type { WebSocketState, WsTopicEvent } from '@hermes/shared-auth';
import {
  applyRigValues,
  controlsFromCapabilities,
  mergeRigValues,
  readableNames,
  type RigControl,
} from '@/lib/rigControls';

/** Cap on the controls this client watches and reads in one `rig.get`. */
export const RIG_WATCH_MAX = 32;
/** Coalesce slider/stepper changes to at most one `rig.set` per this window. */
const SET_COALESCE_MS = 100;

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
 * read once with `rig.get` and streamed via `rig.watch` over `radio.rig`.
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

  // Discover the controls from `rig.controls`, read initial values, start the
  // watch, then stream live values over `radio.rig`. Deferred out of the
  // effect body (mirroring usePtt/useRadioAudio) to avoid a synchronous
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

      const names = readableNames(infos).slice(0, RIG_WATCH_MAX);

      // Initial values in one read; the watch streams changes from here on.
      if (names.length > 0) {
        try {
          const values = (await send('rig.get', { names })) as RigValues;
          if (!cancelled) setConfirmed(values);
        } catch {
          // Values still arrive via radio.rig once the watch is running.
        }
      }

      setLoading(false);

      if (names.length > 0) {
        try {
          await send('rig.watch', { names });
        } catch {
          // The initial read still serves; watch just won't stream updates.
        }
      }
      if (cancelled) return;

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

    queueMicrotask(() => void discover());

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [connectionState, enabled, send, subscribe]);

  // Clear pending coalesce timers on unmount.
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const controls = useMemo(() => {
    return applyRigValues(model, confirmed).map((control) =>
      pending[control.name] !== undefined
        ? { ...control, value: pending[control.name] }
        : control,
    );
  }, [model, confirmed, pending]);

  return { controls, loading, unsupported, error, set, commit, clearError };
}
