'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RigControlInfo, RigValues } from '@hermes/api';
import type { WebSocketState, WsTopicEvent } from '@hermes/shared-auth';
import {
  applyRigValues,
  controlsFromCapabilities,
  dropRigNames,
  mergeRigValues,
  namesInRigValues,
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
  /**
   * Read the readable controls not covered by the bounded watch, in batches.
   * The rig-controls modal calls this when it opens so the long tail of
   * controls (beyond the first {@link RIG_WATCH_MAX}) shows real values.
   */
  readRemaining: () => Promise<void>;
  clearError: () => void;
}

function isRigValues(data: unknown): data is RigValues {
  return typeof data === 'object' && data !== null;
}

/**
 * Read `names` with `rig.get`, chunked at {@link RIG_WATCH_MAX}. A failing
 * chunk is retried one control at a time so a single broken CAT read cannot
 * blank every working control; the names that still fail are returned so the
 * caller can mark them unavailable.
 */
async function readControls(
  send: (cmd: string, args?: unknown) => Promise<unknown>,
  names: string[],
  current: () => boolean,
): Promise<{ values: RigValues; failed: string[] } | null> {
  const values: RigValues = { levels: {}, funcs: {}, parms: {} };
  const failed: string[] = [];
  const merge = (incoming: unknown) => {
    if (!isRigValues(incoming)) return;
    if (incoming.levels) values.levels = { ...values.levels, ...incoming.levels };
    if (incoming.funcs) values.funcs = { ...values.funcs, ...incoming.funcs };
    if (incoming.parms) values.parms = { ...values.parms, ...incoming.parms };
  };

  for (let i = 0; i < names.length; i += RIG_WATCH_MAX) {
    if (!current()) return null;
    const chunk = names.slice(i, i + RIG_WATCH_MAX);
    try {
      merge(await send('rig.get', { names: chunk }));
    } catch {
      // Isolate the failing names: read one at a time so the working controls
      // in the chunk keep their values.
      for (const name of chunk) {
        if (!current()) return null;
        try {
          merge(await send('rig.get', { names: [name] }));
        } catch {
          failed.push(name);
        }
      }
    }
  }
  return current() ? { values, failed } : null;
}

/**
 * useRigControls — discovers the rig's controls from `rig.controls`, reads
 * their initial values, then watches and sets them.
 *
 * Discovery is capability-driven: `rig.controls` returns every control the
 * rig has (name, kind, type, get/set, range). The first {@link RIG_WATCH_MAX}
 * readable names are read once with `rig.get` and streamed via `rig.watch`
 * over `radio.rig`; the remainder are read on demand via {@link readRemaining}
 * (triggered by the modal) so the live poll stays bounded. Reads are chunked
 * with per-name fallback so one failing CAT read is isolated. `set` is
 * optimistic and coalesced to ≤ 10 `rig.set`s per second, with a final value
 * flushed on `commit`; a failed set reverts to the confirmed value.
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
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `pendingRef` is the source of truth for pending overrides, updated
  // synchronously (mirroring usePtt's ref pattern) so `set` → `commit` in the
  // same tick sees the value.
  const pendingRef = useRef<Record<string, number | boolean>>({});
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Ignore replies from reads and writes started in a previous session.
  const generation = useRef(0);
  // The discovered capabilities and the names kept under the bounded watch,
  // captured for `readRemaining`.
  const infosRef = useRef<RigControlInfo[] | null>(null);
  const readId = useRef(0);
  const watchedRef = useRef<Set<string>>(new Set());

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
      // Only write to a control the daemon reported as settable, only while
      // connected, and only with a value of the right shape (a function takes
      // a boolean, a level or parameter a number).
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

  const readRemaining = useCallback(async () => {
    const infos = infosRef.current;
    if (!infos) return;
    const all = readableNames(infos);
    const watched = watchedRef.current;
    const remaining = all.filter((name) => !watched.has(name));
    if (remaining.length === 0) return;

    const session = generation.current;
    const id = ++readId.current;
    const current = () => session === generation.current && id === readId.current;
    const result = await readControls(send, remaining, current);
    if (!result || !current()) return;
    const { values, failed } = result;
    setConfirmed((prev) => dropRigNames(mergeRigValues(prev, values), failed));
    setUnavailable((prev) => {
      const next = new Set(prev);
      for (const name of failed) next.add(name);
      for (const name of remaining) {
        if (!failed.includes(name)) next.delete(name);
      }
      return next;
    });

    // A control may have been unreadable in the previous rig mode. Restore
    // live updates after a successful retry, keeping the original watch cap.
    const received = namesInRigValues(values);
    const names = all.slice(0, RIG_WATCH_MAX).filter(
      (name) => watched.has(name) || received.has(name),
    );
    if (names.length > watched.size) {
      try {
        await send('rig.watch', { names });
        if (current()) watchedRef.current = new Set(names);
      } catch {
        // Keep retrying these controls on demand.
      }
    }
  }, [send]);

  const clearError = useCallback(() => setError(null), []);

  // Discover the controls from `rig.controls`, read initial values, start the
  // watch, then stream live values over `radio.rig`. Deferred out of the
  // effect body (mirroring usePtt/useRadioAudio) to avoid a synchronous
  // `setState` on mount.
  useEffect(() => {
    if (connectionState !== 'connected' || !enabled) {
      // Drop the previous session's values so a reconnect cannot make old
      // readings look current before the next discovery completes. Ref
      // mutations happen synchronously; the state resets are deferred (like
      // `discover` below) to avoid cascading renders from the effect body.
      pendingRef.current = {};
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
      infosRef.current = null;
      watchedRef.current = new Set();
      queueMicrotask(() => {
        setLoading(false);
        setModel([]);
        setConfirmed(null);
        setUnavailable(new Set());
        setUnsupported(false);
        setError(null);
        setPending({});
      });
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    async function discover() {
      if (cancelled) return;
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

      const initial = readableNames(infos).slice(0, RIG_WATCH_MAX);
      const result = await readControls(send, initial, () => !cancelled);
      if (!result || cancelled) return;
      const { values, failed } = result;
      setConfirmed(values);
      setUnavailable(new Set(failed));

      // Older daemons discard the entire watch update if one CAT read fails.
      // Retry excluded names on demand when the operator opens the dialog.
      const names = initial.filter((name) => !failed.includes(name));
      infosRef.current = infos;
      watchedRef.current = new Set(names);
      setLoading(false);

      if (names.length > 0) {
        try {
          await send('rig.watch', { names });
        } catch {
          if (cancelled) return;
          // Retry on demand when the dialog next opens.
          watchedRef.current = new Set();
        }
      }
      if (cancelled) return;

      unsubscribe = subscribe('radio.rig', (event) => {
        if (cancelled || !isRigValues(event.data)) return;
        // Always merge. A snapshot is the watch's whole state, but it can
        // arrive empty — the watch's first CAT read is still in flight right
        // after `rig.get` populated the values — so replacing would wipe
        // them. Merging keeps the known values and later diff events update
        // them; the control list itself comes from `rig.controls`, so stale
        // value buckets can never resurrect a removed control.
        const data = event.data as RigValues;
        const failed = Array.isArray(data.unavailable) ? data.unavailable : [];
        setConfirmed((prev) => dropRigNames(mergeRigValues(prev, data), failed));
        // Watch events are deltas. Only a fresh value clears a failure.
        const received = namesInRigValues(data);
        setUnavailable((prev) => {
          if (!failed.length && !prev.size) return prev;
          const next = new Set(prev);
          received.forEach((name) => next.delete(name));
          failed.forEach((name) => next.add(name));
          return next;
        });
      });
    }

    queueMicrotask(() => void discover());

    return () => {
      cancelled = true;
      generation.current += 1;
      infosRef.current = null;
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
    return applyRigValues(model, confirmed).map((control) => {
      const next =
        pending[control.name] !== undefined
          ? { ...control, value: pending[control.name] }
          : control;
      return unavailable.has(control.name) ? { ...next, unavailable: true } : next;
    });
  }, [model, confirmed, pending, unavailable]);

  return { controls, loading, unsupported, error, set, commit, readRemaining, clearError };
}
