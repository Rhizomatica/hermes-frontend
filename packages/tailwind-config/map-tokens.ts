/**
 * Theme-aware map color tokens for MapLibre GL styles.
 *
 * These tokens keep offline map rendering consistent with the HERMES design
 * system: neutral terrain/water, graphite labels, brand orange reserved for the
 * active station and its breadcrumb trail.
 *
 * Consumed by `buildStyle()` in `apps/hermes-gps/src/lib/mapStyle.ts` and by
 * `MapView` for runtime layers. Keep them in sync with
 * `packages/tailwind-config/theme.css`.
 */

export interface MapThemeTokens {
  /** Canvas background color */
  background: string;
  /** Land / terrain fill color */
  land: string;
  /** Water body fill color */
  water: string;
  /** Primary road / line color */
  road: string;
  /** Label / text color */
  label: string;
  /** Stroke around station dots */
  stationStroke: string;
  /** Other stations (neutral — not the brand colour) */
  station: string;
  /** Active station / user marker accent (brand orange) */
  marker: string;
  /** Breadcrumb trail recent point (brand orange) */
  trailRecent: string;
  /** Breadcrumb trail midpoint (lighter orange) */
  trailMid: string;
  /** Breadcrumb trail old point (pale orange) */
  trailOld: string;
}

/** Light theme tokens */
export const lightMapTokens: MapThemeTokens = {
  background: '#f7f8fa',
  land: '#e2e8f0',
  water: '#d7e3ea',
  road: '#cbd5e1',
  label: '#1f2937',
  stationStroke: '#ffffff',
  station: '#64748b',
  marker: '#f28c28',
  trailRecent: '#f28c28',
  trailMid: '#f6a04d',
  trailOld: '#fbd3a8',
};

/** Dark theme tokens */
export const darkMapTokens: MapThemeTokens = {
  background: '#161b22',
  land: '#1f2937',
  water: '#1b2c38',
  road: '#374151',
  label: '#f3f4f6',
  stationStroke: '#161b22',
  station: '#94a3b8',
  marker: '#f28c28',
  trailRecent: '#f28c28',
  trailMid: '#f6a04d',
  trailOld: '#7c4a1e',
};

/**
 * Resolve the map token set for a given theme.
 *
 * @param isDark Whether the dark theme is active
 * @returns The matching token set
 */
export function getMapTokens(isDark: boolean): MapThemeTokens {
  return isDark ? darkMapTokens : lightMapTokens;
}
