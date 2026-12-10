/**
 * Theme-aware map color tokens for MapLibre GL styles.
 *
 * These tokens keep offline map rendering consistent with the HERMES design
 * system: neutral terrain, a calm blue for water, and brand orange reserved for
 * the active station and its breadcrumb trail.
 *
 * Consumed by `buildStyle()` in `apps/hermes-gps/src/lib/mapStyle.ts`, the
 * shell preview in `apps/hermes-shell/src/lib/miniMapStyle.ts`, and `MapView`
 * for runtime layers. Keep them in sync with
 * `packages/tailwind-config/theme.css`.
 */

export interface MapThemeTokens {
  /** Canvas / no-tile background color */
  background: string;
  /** Land / terrain fill color */
  land: string;
  /** Water body fill color */
  water: string;
  /** Minor road / line color */
  road: string;
  /** Major road / highway line color */
  roadMajor: string;
  /** Administrative boundary line color */
  boundary: string;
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
  background: '#f8fafc',
  land: '#e7ebef',
  water: '#a8c4da',
  road: '#ffffff',
  roadMajor: '#dbe1e7',
  boundary: '#c3ccd6',
  label: '#475569',
  stationStroke: '#ffffff',
  station: '#64748b',
  marker: '#f28c28',
  trailRecent: '#f28c28',
  trailMid: '#f6a04d',
  trailOld: '#fbd3a8',
};

/** Dark theme tokens */
export const darkMapTokens: MapThemeTokens = {
  background: '#141a23',
  land: '#1d2733',
  water: '#1b3a50',
  road: '#3d4a5c',
  roadMajor: '#596b82',
  boundary: '#2c3846',
  label: '#cbd5e1',
  stationStroke: '#141a23',
  station: '#93a1b3',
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
