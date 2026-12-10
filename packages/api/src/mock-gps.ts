import type { Gps } from './types';

/**
 * Shared GPS fixture for local development and UI previews.
 *
 * Fixed position in São Paulo (inside the Brazil PMTiles extract bounds). The
 * GPS app and the shell both use this so their mock modes stay identical.
 * Never used when a real position is available; routes gate it behind
 * `NEXT_PUBLIC_MOCK_GPS=true` or the shell's dev-only `?mockGps=1` flag.
 */
export const MOCK_GPS_BASE = {
  latitude: -23.55052,
  longitude: -46.633308,
} as const;

export function mockGps(): Gps {
  return {
    fix: '3d',
    latitude: MOCK_GPS_BASE.latitude,
    longitude: MOCK_GPS_BASE.longitude,
    altitude_m: 760,
    at: new Date().toISOString(),
    settings: {
      logging: true,
      sample_interval_s: 30,
      file_period_s: 3600,
      email: null,
    },
  };
}
