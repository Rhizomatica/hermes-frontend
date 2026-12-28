import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudioPreference } from './useAudioPreference';

function storage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', storage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useAudioPreference', () => {
  it('defaults to unconfigured with browser mode and mic enabled', () => {
    const { result } = renderHook(() => useAudioPreference());
    expect(result.current.mode).toBe('browser');
    expect(result.current.configured).toBe(false);
    expect(result.current.micEnabled).toBe(true);
    expect(result.current.micDeviceId).toBe('');
    expect(result.current.outputDeviceId).toBe('');
  });

  it('persists the mode and marks it configured', () => {
    const { result } = renderHook(() => useAudioPreference());

    act(() => result.current.setMode('headset'));

    expect(result.current.mode).toBe('headset');
    expect(result.current.configured).toBe(true);
    expect(window.localStorage.getItem('hermes.radio.audioMode')).toBe('headset');
  });

  it('reads the stored choice on mount', () => {
    window.localStorage.setItem('hermes.radio.audioMode', 'headset');
    const { result } = renderHook(() => useAudioPreference());

    expect(result.current.mode).toBe('headset');
    expect(result.current.configured).toBe(true);
  });

  it('ignores a garbage stored mode', () => {
    window.localStorage.setItem('hermes.radio.audioMode', 'loudspeaker');
    const { result } = renderHook(() => useAudioPreference());

    expect(result.current.configured).toBe(false);
    expect(result.current.mode).toBe('browser');
  });

  it('persists the output device id', () => {
    const { result } = renderHook(() => useAudioPreference());

    act(() => result.current.setOutputDeviceId('audiooutput-42'));

    expect(result.current.outputDeviceId).toBe('audiooutput-42');
    expect(window.localStorage.getItem('hermes.radio.outputDeviceId')).toBe('audiooutput-42');
  });

  it('persists the microphone device id', () => {
    const { result } = renderHook(() => useAudioPreference());

    act(() => result.current.setMicDeviceId('audioinput-7'));

    expect(result.current.micDeviceId).toBe('audioinput-7');
    expect(window.localStorage.getItem('hermes.radio.micDeviceId')).toBe('audioinput-7');
  });

  it('persists the microphone enabled flag', () => {
    const { result } = renderHook(() => useAudioPreference());

    act(() => result.current.setMicEnabled(true));

    expect(result.current.micEnabled).toBe(true);
    expect(window.localStorage.getItem('hermes.radio.micEnabled')).toBe('1');
  });
});
