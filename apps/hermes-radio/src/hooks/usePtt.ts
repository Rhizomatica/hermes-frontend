'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import type { WebSocketState } from '@hermes/shared-auth';

export interface PttError {
  code: string;
  message: string;
}

export type PttMode = 'hold' | 'latch';

/** The state and controls returned by `usePtt`. */
export interface UsePttResult {
  keyed: boolean;
  latched: boolean;
  error: PttError | null;
  cooldown: number;
  canTransmit: boolean;
  press: (mode?: PttMode) => Promise<void>;
  release: (options?: { send?: boolean }) => void;
  toggleLatch: () => void;
  clearError: () => void;
}

interface UsePttOptions {
  rxAudioRef?: RefObject<HTMLAudioElement | null>;
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  /** `radio.state.tx`, the daemon's confirmation. */
  tx: boolean;
  connectionState: WebSocketState;
  /** False for readonly users or before radio state arrives. */
  enabled?: boolean;
  watchdogMs?: number;
  /** How long to wait for `radio.state.tx` after a successful key. */
  txConfirmMs?: number;
}

const RATE_LIMIT_COOLDOWN_S = 10;
const PTT_NOTICE_MS = 3_000;

// Direct DOM control keeps the audio change in the input event itself.
function muteSpeaker(speaker?: HTMLAudioElement | null) {
  if (!speaker || speaker.muted) return null;
  speaker.muted = true;
  return speaker;
}

/**
 * usePtt — hold-to-talk state machine with every release path from the
 * contract plan (§6.3): pointer/capture handled by the button, plus window
 * blur, tab hidden, pagehide, beforeunload, socket loss and a local watchdog.
 *
 * It never retries `rate_limited` and never re-keys after a reconnect.
 */
export function usePtt({
  rxAudioRef,
  send,
  tx,
  connectionState,
  enabled = true,
  watchdogMs = 180_000,
  txConfirmMs = 2_000,
}: UsePttOptions): UsePttResult {
  const [keyed, setKeyed] = useState(false);
  const [latched, setLatched] = useState(false);
  const [error, setError] = useState<PttError | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const keyedRef = useRef(false);
  // True from press() until release(): if the reply lands after the operator
  // let go, we must unkey immediately instead of staying in TX.
  const intentRef = useRef(false);
  const pendingRef = useRef(false);
  const mutedByPtt = useRef<HTMLAudioElement | null>(null);
  const restoreRx = useCallback(() => {
    if (mutedByPtt.current) mutedByPtt.current.muted = false;
    mutedByPtt.current = null;
  }, []);

  useEffect(() => {
    keyedRef.current = keyed;
  }, [keyed]);

  const release = useCallback(
    (options?: { send?: boolean }) => {
      intentRef.current = false;
      restoreRx();
      setLatched(false);
      if (!keyedRef.current) return;
      keyedRef.current = false;
      setKeyed(false);
      if (options?.send !== false) {
        void send('radio.ptt', { on: false }).catch(() => {});
      }
    },
    [send, restoreRx],
  );

  const press = useCallback(
    async (mode: PttMode = 'hold') => {
      if (!enabled || cooldown > 0 || keyedRef.current || intentRef.current || pendingRef.current) return;

      // Silence queued speaker audio in the input handler. The microphone
      // still waits for the daemon to acknowledge ownership of PTT.
      mutedByPtt.current = muteSpeaker(rxAudioRef?.current);
      pendingRef.current = true;
      intentRef.current = true;
      setError(null);

      try {
        await send('radio.ptt', { on: true });

        if (!intentRef.current) {
          // Released before the reply: unkey right away.
          void send('radio.ptt', { on: false }).catch(() => {});
          return;
        }

        keyedRef.current = true;
        setKeyed(true);
        setLatched(mode === 'latch');
      } catch (e) {
        restoreRx();
        intentRef.current = false;
        keyedRef.current = false;
        setKeyed(false);
        setLatched(false);

        const err = e as { code?: string; message?: string };
        const code = err.code ?? 'unknown';
        setError({ code, message: err.message ?? 'Could not key the transmitter.' });
        if (code === 'rate_limited') setCooldown(RATE_LIMIT_COOLDOWN_S);
      } finally {
        pendingRef.current = false;
      }
    },
    [cooldown, enabled, send, rxAudioRef, restoreRx],
  );

  const toggleLatch = useCallback(() => {
    if (keyedRef.current) release();
    else void press('latch');
  }, [press, release]);

  // A refusal describes one press, not ongoing ownership of the transmitter.
  // The station may already be in RX when the reply arrives.
  const notice = error?.code === 'busy' || error?.code === 'no_ptt' ? error : null;
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      setError((current) => (current === notice ? null : current));
    }, PTT_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const previousTx = useRef(tx);
  useEffect(() => {
    const returnedToRx = previousTx.current && !tx;
    previousTx.current = tx;
    if (notice && (returnedToRx || connectionState !== 'connected')) {
      queueMicrotask(() => setError((current) => (current === notice ? null : current)));
    }
  }, [notice, tx, connectionState]);

  // Rate-limit cooldown: never retry automatically, just block until it ends.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1_000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Local watchdog.
  useEffect(() => {
    if (!keyed) return;
    const timer = setTimeout(() => release(), watchdogMs);
    return () => clearTimeout(timer);
  }, [keyed, release, watchdogMs]);

  // A successful key that never produces tx means the station did not key.
  useEffect(() => {
    if (!keyed || tx) return;
    const timer = setTimeout(() => {
      setError({ code: 'tx_not_confirmed', message: 'The station did not key.' });
      release();
    }, txConfirmMs);
    return () => clearTimeout(timer);
  }, [keyed, tx, release, txConfirmMs]);

  // Every non-pointer release path.
  useEffect(() => {
    const onBlur = () => release();
    const onHidden = () => {
      if (document.visibilityState === 'hidden') release();
    };
    const onPageHide = () => release();
    const onBeforeUnload = () => release();

    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [release]);

  // A client-side navigation can unmount the page without closing the shared socket.
  useEffect(() => () => release(), [release]);

  // Socket loss: stop local TX but do not send an unkey over a dead socket.
  useEffect(() => {
    if (connectionState !== 'connected' && (keyed || pendingRef.current)) {
      queueMicrotask(() => release({ send: false }));
    }
  }, [connectionState, keyed, release]);

  return {
    keyed,
    latched,
    error,
    cooldown,
    canTransmit: enabled && cooldown === 0,
    press,
    release,
    toggleLatch,
    clearError: () => setError(null),
  };
}
