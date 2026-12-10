'use client';

import { useCallback, useState } from 'react';

/** How the operator hears and speaks. `headset` is control-only over the wire. */
export type AudioMode = 'browser' | 'headset';

const STORAGE_KEY = 'hermes.radio.audioMode';

export interface AudioPreference {
  mode: AudioMode;
  /** False until the operator has chosen once. */
  configured: boolean;
  setMode: (mode: AudioMode) => void;
}

function readStored(): AudioMode | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'headset' || value === 'browser' ? value : null;
  } catch {
    return null;
  }
}

/**
 * useAudioPreference — the operator's audio mode, persisted per device.
 *
 * The choice is explicit (set on the connect screen), never inferred from the
 * user agent. `browser` routes audio over WebRTC; `headset` is control-only
 * and opens no peer connection.
 */
export function useAudioPreference(): AudioPreference {
  const [state, setState] = useState<{ mode: AudioMode; configured: boolean }>(() => {
    const stored = readStored();
    return stored ? { mode: stored, configured: true } : { mode: 'browser', configured: false };
  });

  const setMode = useCallback((mode: AudioMode) => {
    setState({ mode, configured: true });
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Storage may be unavailable (private mode); the in-memory choice stands.
    }
  }, []);

  return { mode: state.mode, configured: state.configured, setMode };
}
