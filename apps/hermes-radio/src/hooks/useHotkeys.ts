'use client';

import { useEffect, useRef } from 'react';

export interface UseHotkeysOptions {
  /** One tuning step: ArrowUp = 1, ArrowDown = -1. */
  onStep: (direction: 1 | -1) => void;
  /** A larger jump: PageUp = 1, PageDown = -1. */
  onJump: (direction: 1 | -1) => void;
  /** Space keydown, hold-to-talk in latch-off mode. */
  onPttPress?: () => void;
  /** Space keyup, or Escape while transmitting. */
  onPttRelease?: () => void;
  /** Arm the Space hold-to-talk shortcut. */
  pttArmed?: boolean;
  /** Arm the Escape release shortcut (only while transmitting). */
  keyed?: boolean;
  /** Disable every shortcut (e.g. readonly/disconnected). */
  enabled?: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  if (el.closest?.('button, a, summary, [role="button"]')) return true;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * useHotkeys — global operating shortcuts: arrows tune, PageUp/PageDown jump,
 * Space is hold-to-talk (latch-off mode) and Escape releases TX. Shortcuts are
 * ignored while typing in a field and when a modifier is held, and never
 * auto-repeat (one keypress = one action).
 */
export function useHotkeys(options: UseHotkeysOptions): void {
  // Keep the latest options in a ref so the listeners are attached once.
  const ref = useRef(options);
  useEffect(() => {
    ref.current = options;
  }, [options]);

  useEffect(() => {
    let spaceHeld = false;

    function onKeyDown(event: KeyboardEvent) {
      const opts = ref.current;
      if (event.key === 'Escape' && opts.keyed) {
        opts.onPttRelease?.();
        return;
      }
      if (opts.enabled === false) return;
      if (isEditableTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.repeat) return;

      switch (event.key) {
        case 'ArrowUp':
          event.preventDefault();
          opts.onStep(1);
          break;
        case 'ArrowDown':
          event.preventDefault();
          opts.onStep(-1);
          break;
        case 'PageUp':
          event.preventDefault();
          opts.onJump(1);
          break;
        case 'PageDown':
          event.preventDefault();
          opts.onJump(-1);
          break;
        case ' ':
          if (opts.pttArmed && opts.onPttPress && !spaceHeld) {
            event.preventDefault();
            spaceHeld = true;
            opts.onPttPress();
          }
          break;
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.key !== ' ') return;
      if (spaceHeld) {
        spaceHeld = false;
        event.preventDefault();
        ref.current.onPttRelease?.();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);
}
