'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useWebSocket } from '@hermes/shared-auth';
import {
  binToFrequency, dBToIntensity, dBToY, parseSpectrumPayload, passbandFrame, spectrumTop,
  type SpectrumFrame,
} from '@/lib/spectrum';

const TRACE = 56;
const AXIS = 20;
const STEP_MS = 50;
const RANGE_DB = 42;

export interface SpectrumProps {
  kind?: 3 | 4;
  waterfallRows?: number;
  lsb?: boolean;
  nativeRate?: number;
  /** Omit for station FFT. A null stream means browser audio is stopped. */
  audio?: MediaStream | null;
}

export default function Spectrum({ kind = 3, waterfallRows = 76, lsb = false,
  nativeRate = 0, audio }: SpectrumProps) {
  const t = useTranslations('radio');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const context = useRef<AudioContext | null>(null);
  const [suspended, setSuspended] = useState(false);
  const { subscribe, subscribeBinary } = useWebSocket();
  const isAudio = audio !== undefined;
  const label = isAudio ? t('audioSpectrum') : t('passband');

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let latest: SpectrumFrame | null = null;
    let top: number | null = null;
    let start = NaN;
    let step = NaN;
    let history: ImageData;
    let previousDraw = 0;
    const dpr = window.devicePixelRatio || 1;
    const traceHeight = Math.round(TRACE * dpr);
    const axisHeight = Math.round(AXIS * dpr);
    const rowHeight = Math.max(1, Math.round(dpr));
    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = traceHeight + axisHeight + waterfallRows * rowHeight;
      history = ctx.createImageData(canvas.width, waterfallRows * rowHeight);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const draw = (frame: SpectrumFrame) => {
      const { width } = canvas;
      const { db, nbins } = frame;
      if (frame.startHz !== start || frame.binHz !== step) {
        history.data.fill(0);
        top = null;
        start = frame.startHz;
        step = frame.binHz;
      }
      top = spectrumTop(db, top);
      const floor = top - RANGE_DB;
      ctx.fillStyle = '#081423';
      ctx.fillRect(0, 0, width, traceHeight + axisHeight);
      ctx.font = Math.round(10 * dpr) + 'px monospace';
      const intervals = width / dpr >= 420 ? 4 : 2;
      for (let i = 0; i <= intervals; i++) {
        const f = i / intervals;
        const x = Math.round(f * (width - 1));
        ctx.fillStyle = '#264158';
        ctx.fillRect(x, 0, 1, traceHeight);
        ctx.fillStyle = '#bcd6e9';
        ctx.textAlign = i === 0 ? 'left' : i === intervals ? 'right' : 'center';
        const hz = binToFrequency(f * (nbins - 1), frame);
        ctx.fillText(isAudio ? String(Math.round(hz)) : (hz / 1000).toFixed(2), x,
          traceHeight + 14 * dpr);
      }
      ctx.strokeStyle = '#5bf3ef';
      ctx.lineWidth = dpr;
      ctx.beginPath();
      for (let i = 0; i < nbins; i++) {
        const x = (width - 1) * i / Math.max(1, nbins - 1);
        ctx.lineTo(x, dBToY(db[i], floor, top, traceHeight - 1));
      }
      ctx.stroke();

      const { data } = history;
      const stride = width * 4;
      data.copyWithin(stride * rowHeight, 0);
      for (let x = 0; x < width; x++) {
        const bin = Math.round(x / Math.max(1, width - 1) * (nbins - 1));
        const v = dBToIntensity(db[bin], floor, top);
        data[4 * x] = (v - 0.58) * 750;
        data[4 * x + 1] = Math.min(290 * v * v, 610 * (1.3 - v));
        data[4 * x + 2] = 22 + Math.min(v * 325, (1 - v) * 420);
        data[4 * x + 3] = 255;
      }
      for (let y = 1; y < rowHeight; y++) data.copyWithin(y * stride, 0, stride);
      ctx.putImageData(history, 0, traceHeight + axisHeight);
    };

    let stop: () => void = () => {};
    let readAudio: (() => SpectrumFrame) | undefined;
    if (!isAudio) {
      // The named subscription requests the data. The local decoder alone
      // does not start a stream on the daemon.
      const detach = subscribeBinary(kind, frame => {
        const parsed = parseSpectrumPayload(frame.payload);
        if (parsed) latest = passbandFrame(parsed, frame.sampleRate, nativeRate, lsb);
      });
      const unsubscribe = subscribe(kind === 4 ? 'radio.spectrum.tx' : 'radio.spectrum.rx', () => {});
      stop = () => { unsubscribe(); detach(); };
    } else if (audio && typeof AudioContext !== 'undefined') {
      const ac = new AudioContext();
      context.current = ac;
      const source = ac.createMediaStreamSource(audio);
      const analyzer = ac.createAnalyser();
      analyzer.fftSize = 4096;
      analyzer.smoothingTimeConstant = 0.45;
      source.connect(analyzer); // No connection to destination: no duplicate playback.
      const bins = new Float32Array(analyzer.frequencyBinCount);
      const binHz = ac.sampleRate / analyzer.fftSize;
      const db = bins.subarray(0, Math.floor(4000 / binHz) + 1);
      const frame = { startHz: 0, binHz, db, nbins: db.length };
      readAudio = () => {
        analyzer.getFloatFrequencyData(bins);
        return frame;
      };
      ac.onstatechange = () => setSuspended(ac.state === 'suspended');
      queueMicrotask(() => { if (context.current === ac) setSuspended(ac.state === 'suspended'); });
      stop = () => {
        ac.onstatechange = null;
        source.disconnect();
        context.current = null;
        void ac.close();
      };
    }

    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - previousDraw < STEP_MS) return;
      const frame = readAudio?.() ?? latest;
      if (!frame) return;
      latest = null;
      previousDraw = now;
      draw(frame);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      stop();
    };
  }, [kind, waterfallRows, lsb, nativeRate, audio, isAudio, subscribe, subscribeBinary]);

  return (
    <figure className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-[#081423]">
      <figcaption className="flex items-center justify-between px-3 py-1 text-xs font-semibold text-slate-200">
        {label}<span className="font-mono text-cyan-300">{isAudio ? 'Hz' : 'kHz'}</span>
      </figcaption>
      <canvas ref={canvasRef} role="img" aria-label={label} className="block w-full"
        style={{ height: TRACE + AXIS + waterfallRows }} />
      {isAudio && (!audio || suspended) && <div className="absolute inset-0 grid place-items-center px-4 text-center text-xs text-slate-300">
        {!audio ? t('startAnalyzer') : <button type="button" className="underline"
          onClick={() => void context.current?.resume()}>{t('resumeAnalyzer')}</button>}
      </div>}
    </figure>
  );
}
