'use client';

import { useCallback, useState } from 'react';

/** How the operator hears and speaks. `headset` is control-only over the wire. */
export type AudioMode = 'browser' | 'headset';

const MODE_KEY = 'hermes.radio.audioMode';
const TRANSMIT_KEY = 'hermes.radio.transmitEnabled';
const OUTPUT_KEY = 'hermes.radio.outputDeviceId';

export interface AudioPreference {
  mode: AudioMode;
  /** False until the operator has chosen once. */
  configured: boolean;
  /** Whether the operator has granted the microphone (browser mode only). */
  transmitEnabled: boolean;
  /** The chosen output device id (empty = default). */
  outputDeviceId: string;
  setMode: (mode: AudioMode) => void;
  setTransmitEnabled: (enabled: boolean) => void;
  setOutputDeviceId: (deviceId: string) => void;
}

function readStored(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable (private mode); the in-memory value stands.
  }
}

function readMode(): AudioMode | null {
  const value = readStored(MODE_KEY);
  return value === 'headset' || value === 'browser' ? value : null;
}

/**
 * useAudioPreference — the operator's audio settings, persisted per device.
 *
 * The mode is explicit (set on the connect screen), never inferred from the
 * user agent. `browser` routes audio over WebRTC; `headset` is control-only
 * and opens no peer connection. `transmitEnabled` records the one-time
 * microphone grant so the operating page can re-establish TX without a second
 * prompt; `outputDeviceId` records the speaker choice.
 */
export function useAudioPreference(): AudioPreference {
  const [state, setState] = useState(() => {
    const storedMode = readMode();
    return {
      mode: (storedMode ?? 'browser') as AudioMode,
      configured: storedMode !== null,
      transmitEnabled: readStored(TRANSMIT_KEY) === '1',
      outputDeviceId: readStored(OUTPUT_KEY) ?? '',
    };
  });

  const setMode = useCallback((mode: AudioMode) => {
    setState((prev) => ({ ...prev, mode, configured: true }));
    writeStored(MODE_KEY, mode);
  }, []);

  const setTransmitEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, transmitEnabled: enabled }));
    writeStored(TRANSMIT_KEY, enabled ? '1' : '0');
  }, []);

  const setOutputDeviceId = useCallback((deviceId: string) => {
    setState((prev) => ({ ...prev, outputDeviceId: deviceId }));
    writeStored(OUTPUT_KEY, deviceId);
  }, []);

  return {
    mode: state.mode,
    configured: state.configured,
    transmitEnabled: state.transmitEnabled,
    outputDeviceId: state.outputDeviceId,
    setMode,
    setTransmitEnabled,
    setOutputDeviceId,
  };
}
