import type { StyleSpecification } from 'maplibre-gl';
import { getMapTokens } from '@hermes/tailwind-config/map-tokens';

/**
 * Tile URL for the shell's mini map.
 *
 * Both dev and production request the archive from the shell origin
 * (`/brazil.pmtiles`). Nginx serves it from the shared tiles root in
 * production; a development-only rewrite proxies it to the GPS dev server.
 * `NEXT_PUBLIC_MAP_TILES_URL` overrides both.
 */
export function mapTilesUrl(): string {
  return process.env.NEXT_PUBLIC_MAP_TILES_URL?.trim() || '/brazil.pmtiles';
}

/**
 * Minimal, label-free style for the dashboard preview.
 *
 * Uses the same Protomaps OpenStreetMap schema and theme tokens as the full
 * GPS map, but only the layers that read at thumbnail size. It is deliberately
 * static: no glyphs, sprites or interactive controls.
 */
export function miniMapStyle(isDark: boolean): StyleSpecification {
  const tokens = getMapTokens(isDark);

  return {
    version: 8,
    sources: {
      openmaptiles: {
        type: 'vector',
        url: `pmtiles://${mapTilesUrl()}`,
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': tokens.background },
      },
      {
        id: 'earth',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'earth',
        paint: { 'fill-color': tokens.land },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: { 'fill-color': tokens.water },
      },
      {
        id: 'roads-minor',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'roads',
        minzoom: 9,
        filter: [
          'none',
          ['==', 'kind', 'highway'],
          ['==', 'kind', 'major_road'],
        ],
        paint: {
          'line-color': tokens.road,
          'line-opacity': 0.7,
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.4, 14, 1.6],
        },
      },
      {
        id: 'roads-major',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'roads',
        filter: ['any', ['==', 'kind', 'highway'], ['==', 'kind', 'major_road']],
        paint: {
          'line-color': tokens.roadMajor,
          'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.6, 12, 3],
        },
      },
      {
        id: 'boundaries-country',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'boundaries',
        filter: ['==', 'kind', 'country'],
        paint: { 'line-color': tokens.boundary, 'line-width': 0.6 },
      },
    ],
  };
}
