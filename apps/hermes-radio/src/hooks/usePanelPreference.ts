'use client';

import { useState } from 'react';
import { readStored, writeStored } from '../lib/preferences';

/** Keep the layout on this browser and station. Always read rig values live. */
export function usePanelPreference(panel: 'rigControls' | 'moreControls') {
  const key = `hermes.radio.${panel}.open`;
  const [open, setOpen] = useState(() => readStored(key) === '1');

  function toggle() {
    setOpen(!open);
    writeStored(key, open ? '0' : '1');
  }

  return [open, toggle] as const;
}
