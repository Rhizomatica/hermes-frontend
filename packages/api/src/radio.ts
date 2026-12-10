import type { Mode } from './types';

/** Every mode the daemon's `Mode` enum can report. */
export const MODES: readonly Mode[] = [
  'LSB',
  'USB',
  'CW',
  'FM',
  'AM',
  'DRM',
  'FT8',
  'JS8',
  'RTTY',
  'DSTAR',
];

/**
 * Modes that only make sense for the modem/decoders. v1 is voice-only, so the
 * UI shows them read-only.
 */
export const DIGITAL_MODES: readonly Mode[] = ['DRM', 'FT8', 'JS8', 'RTTY', 'DSTAR'];

export function isDigitalMode(mode: Mode): boolean {
  return DIGITAL_MODES.includes(mode);
}
