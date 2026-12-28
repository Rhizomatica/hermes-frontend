'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useWebSocket, type WsBinaryFrame } from '@hermes/shared-auth';
import {
  dBToIntensity,
  dBToY,
  parseSpectrumPayload,
  SPECTRUM_MAX_DB,
  SPECTRUM_MIN_DB,
  type SpectrumFrame,
} from '@/lib/spectrum';

const MAX_FPS = 20;
const FRAME_MS = 1000 / MAX_FPS;
/** Height in CSS px of the live-spectrum line region above the waterfall. */
const SPEC_H = 48;

export interface SpectrumProps {
  /** Binary frame kind: 3 = RX, 4 = TX. */
  kind?: number;
  /** Waterfall history rows (memory is flat at this many frames). */
  waterfallRows?: number;
}

/**
 * Spectrum — a live spectrum line over a scrolling waterfall, drawn from the
 * daemon's binary spectrum frames. Drawing is capped at 20 fps, pauses when
 * the tab is hidden, and stops on unmount. The waterfall holds a fixed ring of
 * rows, so memory stays flat.
 *
 * @example
 * <Spectrum kind={3} waterfallRows={120} />
 */
export default function Spectrum({ kind = 3, waterfallRows = 120 }: SpectrumProps) {
  const t = useTranslations('radio');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { subscribe, subscribeBinary } = useWebSocket();

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const context2d = canvasEl.getContext('2d');
    if (!context2d) return;
    // Narrowed aliases so the closures below see non-null types.
    const canvas = canvasEl;
    const ctx = context2d;

    const dpr = window.devicePixelRatio || 1;
    let width = 0; // device pixels
    let height = 0; // device pixels
    let latest: SpectrumFrame | null = null;
    let waterfall: ImageData | null = null;
    let rafId = 0;
    let lastDraw = 0;
    let dirty = false;
    let disposed = false;

    function resize() {
      const cssWidth = canvas.clientWidth;
      const cssHeight = SPEC_H + waterfallRows;
      width = Math.max(1, Math.round(cssWidth * dpr));
      height = Math.max(1, Math.round(cssHeight * dpr));
      canvas.width = width;
      canvas.height = height;
      waterfall = ctx.createImageData(width, Math.max(1, height - Math.round(SPEC_H * dpr)));
      latest = null;
      dirty = true;
    }

    function drawWaterfall() {
      if (!waterfall) return;
      const data = waterfall.data;
      const rowBytes = width * 4;
      const wfRows = waterfall.height;
      if (wfRows <= 0) return;

      // Shift existing rows down one; the new frame fills the top row.
      data.copyWithin(rowBytes, 0, (wfRows - 1) * rowBytes);

      const frame = latest;
      if (frame) {
        for (let x = 0; x < width; x++) {
          const bin = Math.min(frame.nbins - 1, Math.floor((x / width) * frame.nbins));
          const db = frame.db[bin] ?? SPECTRUM_MIN_DB;
          // Dark blue through cyan to amber, one row per received frame.
          const v = Math.round(dBToIntensity(db, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB) * 255);
          const offset = x * 4;
          data[offset] = Math.max(0, (v - 136) * 3);
          data[offset + 1] = Math.min(v * 1.45, 445 - v);
          data[offset + 2] = Math.min(20 + v * 2, 510 - v * 2);
          data[offset + 3] = 255;
        }
      }
      ctx.putImageData(waterfall, 0, height - wfRows);
    }

    function drawSpectrumLine() {
      const yScale = Math.round(SPEC_H * dpr);
      ctx.fillStyle = '#081423';
      ctx.fillRect(0, 0, width, yScale);
      if (!latest) return;
      ctx.beginPath();
      ctx.moveTo(0, yScale);
      for (let x = 0; x <= width; x++) {
        const bin = Math.min(latest.nbins - 1, Math.floor((x / width) * latest.nbins));
        const db = latest.db[bin] ?? SPECTRUM_MIN_DB;
        ctx.lineTo(x, dBToY(db, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB, yScale));
      }
      ctx.strokeStyle = '#54e1e9';
      ctx.lineWidth = dpr;
      ctx.stroke();
    }

    function render() {
      drawWaterfall();
      drawSpectrumLine();
    }

    function tick(now: number) {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      if (!dirty) return;
      if (now - lastDraw < FRAME_MS) return;
      dirty = false;
      lastDraw = now;
      render();
    }

    function onFrame(frame: WsBinaryFrame) {
      const parsed = parseSpectrumPayload(frame.payload);
      if (!parsed) return;
      latest = parsed;
      dirty = true;
    }

    function onVisibility() {
      if (document.hidden) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    }

    // Register the decoder first. subscribeBinary only dispatches local frames.
    // The topic subscription requests the stream and is replayed on reconnect.
    const unsubscribe = subscribeBinary(kind, onFrame);
    const stopStream = subscribe(kind === 4 ? 'radio.spectrum.tx' : 'radio.spectrum.rx', () => {});
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    rafId = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      stopStream();
      unsubscribe();
      observer.disconnect();
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [kind, waterfallRows, subscribe, subscribeBinary]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={t('spectrum')}
      className="block w-full rounded-xl border border-border bg-black"
      style={{ height: SPEC_H + waterfallRows }}
    />
  );
}
