'use client';

import { useCallback, useState } from 'react';

/** How the operator hears and speaks. `headset` is control-only over the wire. */
export type AudioMode = 'browser' | 'headset';

const MODE_KEY = 'hermes.radio.audioMode';
const MIC_ENABLED_KEY = 'hermes.radio.micEnabled';
const MIC_KEY = 'hermes.radio.micDeviceId';
const OUTPUT_KEY = 'hermes.radio.outputDeviceId';

export interface AudioPreference {
  mode: AudioMode;
  /** False until the operator has chosen once. */
  configured: boolean;
  /** Whether the operator has enabled the microphone (browser mode only). */
  micEnabled: boolean;
  /** The chosen microphone (input) device id (empty = default). */
  micDeviceId: string;
  /** The chosen output device id (empty = default). */
  outputDeviceId: string;
  setMode: (mode: AudioMode) => void;
  setMicEnabled: (enabled: boolean) => void;
  setMicDeviceId: (deviceId: string) => void;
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
 * and opens no peer connection. `outputDeviceId` records the speaker choice.
 */
export function useAudioPreference(): AudioPreference {
  const [state, setState] = useState(() => {
    const storedMode = readMode();
    return {
      mode: (storedMode ?? 'browser') as AudioMode,
      configured: storedMode !== null,
      micEnabled: readStored(MIC_ENABLED_KEY) === '1',
      micDeviceId: readStored(MIC_KEY) ?? '',
      outputDeviceId: readStored(OUTPUT_KEY) ?? '',
    };
  });

  const setMode = useCallback((mode: AudioMode) => {
    setState((prev) => ({ ...prev, mode, configured: true }));
    writeStored(MODE_KEY, mode);
  }, []);

  const setMicEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, micEnabled: enabled }));
    writeStored(MIC_ENABLED_KEY, enabled ? '1' : '0');
  }, []);

  const setMicDeviceId = useCallback((deviceId: string) => {
    setState((prev) => ({ ...prev, micDeviceId: deviceId }));
    writeStored(MIC_KEY, deviceId);
  }, []);

  const setOutputDeviceId = useCallback((deviceId: string) => {
    setState((prev) => ({ ...prev, outputDeviceId: deviceId }));
    writeStored(OUTPUT_KEY, deviceId);
  }, []);

  return {
    mode: state.mode,
    configured: state.configured,
    micEnabled: state.micEnabled,
    micDeviceId: state.micDeviceId,
    outputDeviceId: state.outputDeviceId,
    setMode,
    setMicEnabled,
    setMicDeviceId,
    setOutputDeviceId,
  };
}
