import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useHotkeys, type UseHotkeysOptions } from './useHotkeys';

function setup(overrides: Partial<UseHotkeysOptions> = {}) {
  const options: UseHotkeysOptions = {
    onStep: vi.fn(),
    onJump: vi.fn(),
    onPttPress: vi.fn(),
    onPttRelease: vi.fn(),
    pttArmed: true,
    keyed: false,
    enabled: true,
    ...overrides,
  };
  const hook = renderHook((props: UseHotkeysOptions) => useHotkeys(props), { initialProps: options });
  return { options, rerender: hook.rerender, unmount: hook.unmount };
}

function key(type: 'keydown' | 'keyup', keyName: string, target?: EventTarget) {
  const event = new KeyboardEvent(type, { key: keyName, bubbles: true, cancelable: true });
  (target ?? window).dispatchEvent(event);
  return event;
}

describe('useHotkeys', () => {
  it('keeps Space on a focused ALE button from keying the radio', () => {
    const { options } = setup();
    const button = document.createElement('button');
    document.body.append(button);
    key('keydown', ' ', button);
    key('keyup', ' ', button);
    button.remove();
    expect(options.onPttPress).not.toHaveBeenCalled();
  });

  it('tunes with the arrow keys', () => {
    const { options } = setup();
    key('keydown', 'ArrowUp');
    key('keydown', 'ArrowDown');
    expect(options.onStep).toHaveBeenNthCalledWith(1, 1);
    expect(options.onStep).toHaveBeenNthCalledWith(2, -1);
  });

  it('jumps with PageUp/PageDown', () => {
    const { options } = setup();
    key('keydown', 'PageUp');
    key('keydown', 'PageDown');
    expect(options.onJump).toHaveBeenNthCalledWith(1, 1);
    expect(options.onJump).toHaveBeenNthCalledWith(2, -1);
  });

  it('presses on Space keydown and releases on Space keyup', () => {
    const { options } = setup();
    key('keydown', ' ');
    expect(options.onPttPress).toHaveBeenCalledTimes(1);
    key('keyup', ' ');
    expect(options.onPttRelease).toHaveBeenCalledTimes(1);
  });

  it('does not press PTT when pttArmed is false', () => {
    const { options } = setup({ pttArmed: false });
    key('keydown', ' ');
    expect(options.onPttPress).not.toHaveBeenCalled();
  });

  it('releases on Escape only while transmitting', () => {
    const { options } = setup({ keyed: true });
    key('keydown', 'Escape');
    expect(options.onPttRelease).toHaveBeenCalledTimes(1);

    const idle = setup({ keyed: false });
    key('keydown', 'Escape');
    expect(idle.options.onPttRelease).not.toHaveBeenCalled();
  });

  it('still releases on Escape while transmitting when the modal disables presses', () => {
    const { options } = setup({ keyed: true, enabled: false });
    key('keydown', 'Escape');
    expect(options.onPttRelease).toHaveBeenCalledTimes(1);
  });

  it('ignores shortcuts while typing in an input', () => {
    const { options } = setup();
    const input = document.createElement('input');
    document.body.appendChild(input);
    key('keydown', 'ArrowUp', input);
    key('keydown', ' ', input);
    expect(options.onStep).not.toHaveBeenCalled();
    expect(options.onPttPress).not.toHaveBeenCalled();
    document.body.removeChild(input);
  });

  it('ignores shortcuts when a modifier is held', () => {
    const { options } = setup();
    const event = new KeyboardEvent('keydown', { key: 'ArrowUp', ctrlKey: true, bubbles: true });
    window.dispatchEvent(event);
    expect(options.onStep).not.toHaveBeenCalled();
  });

  it('does nothing when disabled', () => {
    const { options } = setup({ enabled: false });
    key('keydown', 'ArrowUp');
    key('keydown', ' ');
    expect(options.onStep).not.toHaveBeenCalled();
    expect(options.onPttPress).not.toHaveBeenCalled();
  });

  it('does not repeat on held keys', () => {
    const { options } = setup();
    const event = new KeyboardEvent('keydown', { key: 'ArrowUp', repeat: true, bubbles: true });
    window.dispatchEvent(event);
    expect(options.onStep).not.toHaveBeenCalled();
  });
});
