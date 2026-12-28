'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { RtcAnswer } from '@hermes/api';
import type { WebSocketState } from '@hermes/shared-auth';

export type RxState = 'idle' | 'starting' | 'listening' | 'error';
export type TxState = 'idle' | 'requesting' | 'ready' | 'error';

/** How long to wait for ICE gathering before sending the offer anyway. */
const ICE_TIMEOUT_MS = 2_000;
/** Opus bitrate cap in bits per second. HF audio is narrowband. */
const OPUS_MAX_BITRATE = 32_000;

export interface UseRadioAudioOptions {
  /** `sendCommand` from `useRadio`, used for `rtc.offer` / `rtc.close`. */
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  connectionState: WebSocketState;
  /** True while this client holds PTT — the mic track is unmuted only then. */
  keyed: boolean;
  /** The `<audio>` element that plays the station's audio. */
  audioRef: RefObject<HTMLAudioElement | null>;
  /** Selected microphone device id (empty = browser default). */
  micDeviceId?: string;
}

export interface UseRadioAudioResult {
  /** False when the browser has no WebRTC (shows the `not_supported` state). */
  supported: boolean;
  connected: boolean;
  receivedStream: MediaStream | null;
  /** Local mic for analysis only while this client holds PTT. */
  transmittingStream: MediaStream | null;
  rxState: RxState;
  txState: TxState;
  /** `play()` was rejected and needs a second explicit tap (iOS). */
  unlockFailed: boolean;
  error: string | null;
  /** Start receive audio. Must be called from a user gesture. */
  startRx: () => Promise<void>;
  /** Retry the audio-element unlock after a rejected `play()`. */
  retryUnlock: () => Promise<void>;
  /** Stop receiving: `rtc.close` on the station and a local teardown. */
  stopRx: () => void;
  /** Request the microphone and start transmitting (user gesture). */
  enableTx: () => Promise<void>;
  /** Stop the microphone and renegotiate the session back to RX-only. */
  disableTx: () => void;
  clearError: () => void;
}

/**
 * useRadioAudio — one `RTCPeerConnection` for the station's audio (contract
 * plan §6.4). The socket carries the signaling: `rtc.offer`/`rtc.close`.
 *
 * RX starts only from a user gesture (`startRx`), which also unlocks iOS
 * playback. The microphone is requested separately (`enableTx`) with the
 * browser's voice processing disabled, stays muted until `radio.ptt` succeeds
 * (the `keyed` prop), and is muted again the moment it releases. A dropped
 * socket tears everything down; audio is never re-negotiated automatically.
 */
export function useRadioAudio({
  send,
  connectionState,
  keyed,
  audioRef,
  micDeviceId,
}: UseRadioAudioOptions): UseRadioAudioResult {
  const [receivedStream, setReceivedStream] = useState<MediaStream | null>(null);
  const [microphone, setMicrophone] = useState<MediaStream | null>(null);
  const [connected, setConnected] = useState(false);
  const [rxState, setRxState] = useState<RxState>('idle');
  const [txState, setTxState] = useState<TxState>('idle');
  const [unlockFailed, setUnlockFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generation = useRef(0);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const rxActiveRef = useRef(false);
  const txActiveRef = useRef(false);
  const sentCloseRef = useRef(false);

  const supported = typeof RTCPeerConnection !== 'undefined';

  const teardown = useCallback(() => {
    const pc = pcRef.current;
    generation.current++;
    pcRef.current = null;
    setConnected(false);
    setReceivedStream(null);
    setMicrophone(null);
    rxActiveRef.current = false;
    txActiveRef.current = false;

    if (pc) {
      try {
        pc.close();
      } catch {
        // Ignore: the peer may already be closed.
      }
    }

    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    micTrackRef.current = null;

    if (audioRef.current) {
      audioRef.current.srcObject = null;
    }
  }, [audioRef]);

  const onTrack = useCallback(
    (event: RTCTrackEvent) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      if (audioRef.current) {
        audioRef.current.srcObject = stream;
        setReceivedStream(stream);
      }
    },
    [audioRef],
  );

  const ensurePeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection();
    sentCloseRef.current = false;
    pc.addEventListener('track', onTrack);
    pc.addEventListener('connectionstatechange', () => {
      if (pcRef.current !== pc) return;
      setConnected(pc.connectionState === 'connected');
      if (pc.connectionState === 'failed') {
        teardown();
        setRxState('error');
        setTxState('idle');
        setError('WebRTC connection failed.');
      }
    });
    pcRef.current = pc;
    return pc;
  }, [onTrack, teardown]);

  const waitForIceComplete = useCallback((pc: RTCPeerConnection) => {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, ICE_TIMEOUT_MS);
      const onState = () => {
        if (pc.iceGatheringState === 'complete') {
          window.clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', onState);
          resolve();
        }
      };
      pc.addEventListener('icegatheringstatechange', onState);
    });
  }, []);

  const negotiate = useCallback(
    async (rx: boolean, tx: boolean) => {
      const pc = pcRef.current;
      if (!pc) throw new Error('No peer connection.');

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceComplete(pc);

      const sdp = pc.localDescription?.sdp;
      if (!sdp) throw new Error('No local SDP.');

      const reply = (await send('rtc.offer', { sdp, rx, tx })) as RtcAnswer;
      await pc.setRemoteDescription({ type: 'answer', sdp: reply.sdp });
    },
    [send, waitForIceComplete],
  );

  const playAudio = useCallback(async () => {
    const element = audioRef.current;
    if (!element) return;
    try {
      await element.play();
      setUnlockFailed(false);
    } catch {
      setUnlockFailed(true);
    }
  }, [audioRef]);

  const startRx = useCallback(async () => {
    if (rxState === 'starting' || rxState === 'listening') return;
    setError(null);
    setRxState('starting');

    try {
      const pc = ensurePeerConnection();
      // Add the receive-only transceiver only when there is none yet.
      if (pc.getTransceivers().every((t) => t.direction !== 'recvonly')) {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }
      rxActiveRef.current = true;

      await negotiate(true, txActiveRef.current);
      rxActiveRef.current = true;
      setRxState('listening');
      await playAudio();
    } catch (e) {
      const err = e as { code?: string; message?: string };
      const code = err.code ?? 'unknown';
      setError(code === 'not_supported' ? 'not_supported' : err.message ?? 'Could not start audio.');
      setRxState('error');
      teardown();
    }
  }, [ensurePeerConnection, negotiate, playAudio, rxState, teardown]);

  const retryUnlock = useCallback(async () => {
    await playAudio();
  }, [playAudio]);

  const stopRx = useCallback(() => {
    if (pcRef.current && connectionState === 'connected' && !sentCloseRef.current) {
      sentCloseRef.current = true;
      void send('rtc.close').catch(() => {});
    }
    teardown();
    setRxState('idle');
    setTxState('idle');
  }, [connectionState, send, teardown]);

  const configureOpus = useCallback((pc: RTCPeerConnection, sender: RTCRtpSender) => {
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate = OPUS_MAX_BITRATE;
      void sender.setParameters(params).catch(() => {});
    } catch {
      // A hint, not a hard requirement: some browsers reject it.
    }
  }, []);

  const enableTx = useCallback(async () => {
    if (txState === 'requesting' || txState === 'ready') return;
    setError(null);
    setTxState('requesting');
    const request = generation.current;

    const constraints: MediaStreamConstraints = {
      audio: {
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        ...(micDeviceId ? { deviceId: { exact: micDeviceId } } : {}),
      },
    };

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch {
      // Microphone unavailable (permission denied or no device): still open
      // receive audio so the operator can listen without transmitting.
      if (request === generation.current) {
        setTxState('idle');
        await startRx();
      }
      return;
    }

    if (request !== generation.current) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    try {
      const track = stream.getAudioTracks()[0];
      if (!track) throw new Error('No microphone track.');

      micStreamRef.current = stream;
      micTrackRef.current = track;
      // Muted until `radio.ptt` succeeds (`keyed` becomes true).
      track.enabled = false;

      const pc = ensurePeerConnection();
      if (pc.getTransceivers().every((t) => t.direction !== 'recvonly')) {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }
      // A TX session also receives: the transceiver above is recvonly.
      rxActiveRef.current = true;
      const sender = pc.addTrack(track, stream);
      configureOpus(pc, sender);
      txActiveRef.current = true;

      await negotiate(true, true);
      if (request !== generation.current) return;
      setMicrophone(stream);
      setTxState('ready');
      setRxState('listening');
      await playAudio();
    } catch (e) {
      if (request !== generation.current) return;
      const err = e as { message?: string };
      setTxState('error');
      setError(err.message ?? 'Could not enable the microphone.');
      micStreamRef.current?.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
      micTrackRef.current = null;
    }
  }, [configureOpus, ensurePeerConnection, negotiate, txState, micDeviceId, playAudio, startRx]);

  const disableTx = useCallback(() => {
    const pc = pcRef.current;
    if (pc && txActiveRef.current) {
      txActiveRef.current = false;
      for (const sender of pc.getSenders()) {
        if (sender.track) pc.removeTrack(sender);
      }
      // Renegotiate back to RX-only; fire-and-forget, no mic on the wire.
      void negotiate(rxActiveRef.current, false).catch(() => {});
    }

    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    micTrackRef.current = null;
    setMicrophone(null);
    setTxState('idle');
  }, [negotiate]);

  // Unmute only while PTT is held, and mute again immediately on release.
  useEffect(() => {
    const track = micTrackRef.current;
    if (!track) return;
    track.enabled = txState === 'ready' && keyed;
  }, [keyed, txState]);

  // A dropped or reconnecting socket must never leave audio half-open.
  useEffect(() => {
    if (connectionState === 'connected') return;
    // Defer out of the effect body, mirroring usePtt's socket-loss handling.
    queueMicrotask(() => {
      sentCloseRef.current = false;
      teardown();
      setRxState('idle');
      setTxState('idle');
    });
  }, [connectionState, teardown]);

  // Tear down on unmount; never leave the mic or the peer connection open.
  useEffect(() => {
    return () => {
      if (pcRef.current && connectionState === 'connected' && !sentCloseRef.current) {
        void send('rtc.close').catch(() => {});
      }
      teardown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    supported,
    receivedStream,
    transmittingStream: keyed && txState === 'ready' ? microphone : null,
    connected,
    rxState,
    txState,
    unlockFailed,
    error,
    startRx,
    retryUnlock,
    stopRx,
    enableTx,
    disableTx,
    clearError: () => setError(null),
  };
}
