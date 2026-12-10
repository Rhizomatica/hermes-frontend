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
  it('defaults to unconfigured with browser mode', () => {
    const { result } = renderHook(() => useAudioPreference());
    expect(result.current.mode).toBe('browser');
    expect(result.current.configured).toBe(false);
  });

  it('persists the choice and marks it configured', () => {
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

  it('ignores a garbage stored value', () => {
    window.localStorage.setItem('hermes.radio.audioMode', 'loudspeaker');
    const { result } = renderHook(() => useAudioPreference());

    expect(result.current.configured).toBe(false);
    expect(result.current.mode).toBe('browser');
  });
});
