import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RefObject } from 'react';
import { useRadioAudio } from './useRadioAudio';

/* ------------------------------------------------------------------ *
 * Minimal fakes: RTCPeerConnection, getUserMedia and an audio element.
 * ------------------------------------------------------------------ */

interface FakeTrack {
  enabled: boolean;
  stop: ReturnType<typeof vi.fn>;
}
interface FakeStream {
  getAudioTracks: () => FakeTrack[];
  getTracks: () => FakeTrack[];
}

interface FakeSender {
  track: FakeTrack | null;
  getParameters: () => { encodings: Array<{ maxBitrate?: number }> };
  setParameters: (p: { encodings: Array<{ maxBitrate?: number }> }) => Promise<void>;
}
interface FakeTransceiver {
  direction: string;
}

class FakeRTCPeerConnection {
  static instances: FakeRTCPeerConnection[] = [];
  localDescription: { sdp: string } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  iceGatheringState = 'new';
  closed = false;
  parameters: { encodings: Array<{ maxBitrate?: number }> } = { encodings: [] };
  private listeners: Record<string, Array<(e: unknown) => void>> = {};
  private transceivers: FakeTransceiver[] = [];
  private senders: FakeSender[] = [];

  constructor() {
    FakeRTCPeerConnection.instances.push(this);
  }
  addEventListener(type: string, handler: (e: unknown) => void) {
    (this.listeners[type] ??= []).push(handler);
  }
  removeEventListener(type: string, handler: (e: unknown) => void) {
    this.listeners[type] = (this.listeners[type] ?? []).filter((h) => h !== handler);
  }
  addTransceiver(_kind: string, init?: { direction?: string }) {
    const transceiver = { direction: init?.direction ?? 'sendrecv' };
    this.transceivers.push(transceiver);
    return transceiver;
  }
  getTransceivers() {
    return this.transceivers;
  }
  async createOffer() {
    return { type: 'offer', sdp: 'offer-sdp' };
  }
  async setLocalDescription(desc: { sdp: string }) {
    this.localDescription = desc;
    this.iceGatheringState = 'complete';
    this.fire('icegatheringstatechange', {});
  }
  async setRemoteDescription(desc: { type: string; sdp: string }) {
    this.remoteDescription = desc;
  }
  addTrack(track: FakeTrack, _stream: FakeStream) {
    const sender: FakeSender = {
      track,
      getParameters: () => this.parameters,
      setParameters: async (p) => {
        this.parameters = p;
      },
    };
    this.senders.push(sender);
    return sender;
  }
  getSenders() {
    return this.senders;
  }
  removeTrack(sender: FakeSender) {
    this.senders = this.senders.filter((s) => s !== sender);
  }
  close() {
    this.closed = true;
  }
  fireTrack(stream: FakeStream) {
    this.fire('track', { track: stream.getAudioTracks()[0], streams: [stream] });
  }
  private fire(type: string, event: unknown) {
    (this.listeners[type] ?? []).forEach((h) => h(event));
  }
}

function makeStream(enabled = true): FakeStream {
  const track: FakeTrack = { enabled, stop: vi.fn() };
  return { getAudioTracks: () => [track], getTracks: () => [track] };
}

function lastPeer(): FakeRTCPeerConnection {
  return FakeRTCPeerConnection.instances[FakeRTCPeerConnection.instances.length - 1];
}

/* ------------------------------------------------------------------ *
 * Test setup.
 * ------------------------------------------------------------------ */

type SendMock = ReturnType<typeof vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>>;

interface SetupOptions {
  send?: SendMock;
  connectionState?: 'connected' | 'connecting' | 'disconnected' | 'reconnecting';
  keyed?: boolean;
}

function setup(options: SetupOptions = {}) {
  const send: SendMock = options.send ??
    vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd: string) => {
      if (cmd === 'rtc.offer') return { sdp: 'answer-sdp' };
      return {};
    });
  const initial = {
    send,
    connectionState: options.connectionState ?? 'connected',
    keyed: options.keyed ?? false,
  };

  const audio = document.createElement('audio') as HTMLAudioElement;
  Object.defineProperty(audio, 'play', { value: vi.fn().mockResolvedValue(undefined) });
  Object.defineProperty(audio, 'srcObject', { value: null, writable: true });

  const audioRef: RefObject<HTMLAudioElement | null> = { current: audio };
  const hook = renderHook((props: typeof initial) => useRadioAudio({ ...props, audioRef }), {
    initialProps: initial,
  });

  return {
    send,
    audio,
    result: hook.result,
    rerender: (patch: Partial<typeof initial>) => hook.rerender({ ...initial, ...patch }),
  };
}

function stubUserMedia(stream: FakeStream) {
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia },
    configurable: true,
  });
  return getUserMedia;
}

beforeEach(() => {
  FakeRTCPeerConnection.instances = [];
  (globalThis as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection =
    FakeRTCPeerConnection;
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia: vi.fn() },
    configurable: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as unknown as { RTCPeerConnection?: unknown }).RTCPeerConnection;
});

/* ------------------------------------------------------------------ *
 * Tests.
 * ------------------------------------------------------------------ */

describe('useRadioAudio', () => {
  it('reports not_supported when WebRTC is unavailable', () => {
    delete (globalThis as unknown as { RTCPeerConnection?: unknown }).RTCPeerConnection;
    const { result } = setup();
    expect(result.current.supported).toBe(false);
  });

  it('negotiates a receive-only session on startRx', async () => {
    const { result, send } = setup();

    await act(async () => {
      await result.current.startRx();
    });

    expect(send).toHaveBeenCalledWith('rtc.offer', {
      sdp: 'offer-sdp',
      rx: true,
      tx: false,
    });
    expect(lastPeer().remoteDescription).toEqual({ type: 'answer', sdp: 'answer-sdp' });
    expect(result.current.rxState).toBe('listening');
  });

  it('attaches the remote stream to the audio element', async () => {
    const { result, audio } = setup();
    const stream = makeStream();

    await act(async () => {
      await result.current.startRx();
    });
    act(() => lastPeer().fireTrack(stream));

    expect(audio.srcObject).toBe(stream);
    expect(audio.play).toHaveBeenCalled();
  });

  it('closes the peer and the station session on stopRx', async () => {
    const { result, send } = setup();

    await act(async () => {
      await result.current.startRx();
    });
    send.mockClear();
    act(() => result.current.stopRx());

    expect(send).toHaveBeenCalledWith('rtc.close');
    expect(lastPeer().closed).toBe(true);
    expect(result.current.rxState).toBe('idle');
  });

  it('requests the mic with radio-safe constraints and keeps it muted', async () => {
    const stream = makeStream();
    stubUserMedia(stream);
    const { result, send } = setup();

    await act(async () => {
      await result.current.enableTx();
    });

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: {
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    expect(stream.getAudioTracks()[0].enabled).toBe(false);
    expect(send).toHaveBeenLastCalledWith('rtc.offer', {
      sdp: 'offer-sdp',
      rx: true,
      tx: true,
    });
    expect(result.current.txState).toBe('ready');
  });

  it('caps the Opus sender bitrate around 32 kbit/s', async () => {
    stubUserMedia(makeStream());
    const { result } = setup();

    await act(async () => {
      await result.current.enableTx();
    });

    expect(lastPeer().parameters.encodings[0].maxBitrate).toBe(32_000);
  });

  it('unmutes the mic only while PTT is held', async () => {
    const stream = makeStream();
    stubUserMedia(stream);
    const { result, rerender } = setup();

    await act(async () => {
      await result.current.enableTx();
    });
    const track = stream.getAudioTracks()[0];

    expect(result.current.transmittingStream).toBeNull();
    rerender({ keyed: true });
    expect(track.enabled).toBe(true);
    expect(result.current.transmittingStream).toBe(stream);

    rerender({ keyed: false });
    expect(track.enabled).toBe(false);
    expect(result.current.transmittingStream).toBeNull();
  });

  it('stops a late microphone grant after a disconnect', async () => {
    const stream = makeStream();
    let grant!: (s: FakeStream) => void;
    stubUserMedia(stream).mockReturnValue(new Promise(resolve => { grant = resolve; }));
    const { result, rerender, send } = setup();
    let pending!: Promise<void>;
    act(() => { pending = result.current.enableTx(); });
    rerender({ connectionState: 'reconnecting' });
    await act(async () => {});
    await act(async () => { grant(stream); await pending; });
    expect(stream.getAudioTracks()[0].stop).toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(result.current.txState).toBe('idle');
  });

  it('falls back to receive-only when the microphone is denied', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockRejectedValue(new Error('NotAllowedError')) },
      configurable: true,
    });
    const { result, send } = setup();

    await act(async () => {
      await result.current.enableTx();
    });

    expect(send).toHaveBeenLastCalledWith('rtc.offer', { sdp: 'offer-sdp', rx: true, tx: false });
    expect(result.current.rxState).toBe('listening');
    expect(result.current.txState).toBe('idle');
  });

  it('drops a refused TX peer before trying receive-only audio', async () => {
    const stream = makeStream();
    const mic = stubUserMedia(stream);
    const { result, send } = setup();
    send.mockRejectedValueOnce(Object.assign(new Error('TX refused'), { code: 'forbidden' }));
    await act(async () => { await result.current.enableTx(); });
    expect(stream.getAudioTracks()[0].stop).toHaveBeenCalled();
    expect(lastPeer().closed).toBe(true);
    mic.mockRejectedValueOnce(new Error('NotAllowedError'));
    await act(async () => { await result.current.enableTx(); });
    expect(send).toHaveBeenLastCalledWith('rtc.offer', { sdp: 'offer-sdp', rx: true, tx: false });
    expect(result.current.rxState).toBe('listening');
  });

  it('tears down without rtc.close when the socket drops', async () => {
    stubUserMedia(makeStream());
    const { result, rerender, send } = setup();

    await act(async () => {
      await result.current.startRx();
      await result.current.enableTx();
    });
    expect(result.current.rxState).toBe('listening');
    expect(result.current.txState).toBe('ready');

    send.mockClear();
    rerender({ connectionState: 'reconnecting' });
    await act(async () => {});

    expect(result.current.rxState).toBe('idle');
    expect(result.current.txState).toBe('idle');
    expect(lastPeer().closed).toBe(true);
    expect(send).not.toHaveBeenCalled();
  });
});
