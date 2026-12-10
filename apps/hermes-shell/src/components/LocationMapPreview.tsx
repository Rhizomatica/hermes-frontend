'use client';

import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useTheme } from '@hermes/ui';
import { miniMapStyle } from '@/lib/miniMapStyle';

interface LocationMapPreviewProps {
  latitude: number;
  longitude: number;
}

let protocolRegistered = false;

function ensureProtocol(): void {
  if (protocolRegistered) return;
  const protocol = new Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile.bind(protocol));
  protocolRegistered = true;
}

/**
 * LocationMapPreview — the static MapLibre canvas for {@link LocationMapCard}.
 *
 * Non-interactive by design: no pan, zoom, controls or attribution widget. The
 * card supplies the accessible title, coordinates and attribution.
 */
export default function LocationMapPreview({ latitude, longitude }: LocationMapPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const initialRef = useRef({ latitude, longitude });
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const initialDarkRef = useRef(isDark);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    ensureProtocol();
    const center: [number, number] = [
      initialRef.current.longitude,
      initialRef.current.latitude,
    ];
    const map = new maplibregl.Map({
      container,
      style: miniMapStyle(initialDarkRef.current),
      center,
      zoom: 11,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
    });
    mapRef.current = map;

    const markerEl = document.createElement('div');
    markerEl.style.cssText = [
      'width:14px',
      'height:14px',
      'border-radius:9999px',
      'background:var(--brand)',
      'border:3px solid var(--card)',
      'box-shadow:0 0 0 4px color-mix(in srgb, var(--brand) 28%, transparent)',
    ].join(';');

    const marker = new maplibregl.Marker({ element: markerEl, anchor: 'center' })
      .setLngLat(center)
      .addTo(map);
    markerRef.current = marker;

    map.on('load', () => map.resize());

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => map.resize());
      observer.observe(container);
    }

    return () => {
      observer?.disconnect();
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    mapRef.current?.setStyle(miniMapStyle(isDark));
  }, [isDark]);

  useEffect(() => {
    const center: [number, number] = [longitude, latitude];
    mapRef.current?.setCenter(center);
    markerRef.current?.setLngLat(center);
  }, [latitude, longitude]);

  return <div ref={containerRef} className="h-full w-full" aria-hidden="true" />;
}
