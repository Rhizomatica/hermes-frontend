'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useWebSocket } from '@hermes/shared-auth';
import {
  binToFrequency, dBToIntensity, dBToY, parseSpectrumPayload, passbandFrame, spectrumTop, txAudioFrame,
  rowAt, SpectrumQueue, spectrumPixel, type SpectrumFrame,
} from '@/lib/spectrum';

const TRACE = 56;
const AXIS = 20;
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
  const tx = kind === 4;
  const audioAxis = isAudio || tx;
  const label = tx
    ? (isAudio ? t('txMic') : t('txInput'))
    : (isAudio ? t('audioSpectrum') : t('passband'));
  const peakLabel = useRef<HTMLSpanElement>(null);
  const waiting = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    // Resolve the canvas palette once per stream, outside the draw loop.
    const style = getComputedStyle(canvas);
    const background = style.getPropertyValue('--spectrum-background').trim();
    const grid = style.getPropertyValue('--spectrum-grid').trim();
    const axis = style.getPropertyValue('--spectrum-axis').trim();
    const trace = style.getPropertyValue(tx ? '--spectrum-tx' : '--spectrum-rx').trim();
    const queue = new SpectrumQueue();
    let top: number | null = null;
    let start = NaN;
    let step = NaN;
    let history: ImageData;
    let previousRow = -1;
    let lastSignal = 0;
    let lastPeak = 0;
    let peak = 0;
    const dpr = window.devicePixelRatio || 1;
    let traceHeight: number;
    const axisHeight = Math.round(AXIS * dpr);
    const rowHeight = Math.max(1, Math.round(dpr));
    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      // Share a short canvas with the waterfall even when a warning takes
      // another line. Keep the normal peak trace height on larger displays.
      const available = Math.max(2, canvas.clientHeight - AXIS);
      const traceRows = Math.min(TRACE, Math.floor(available / 2));
      traceHeight = Math.round(traceRows * dpr);
      const rows = available - traceRows;
      canvas.height = traceHeight + axisHeight + rows * rowHeight;
      history = ctx.createImageData(canvas.width, rows * rowHeight);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const scroll = (rows: number) => {
      const stride = canvas.width * 4 * rowHeight;
      const bytes = Math.min(history.data.length, rows * stride);
      history.data.copyWithin(bytes, 0);
      history.data.fill(0, 0, bytes);
    };

    const draw = (frame: SpectrumFrame, held: boolean) => {
      const { width } = canvas;
      const { db, nbins } = frame;
      if (frame.startHz !== start || frame.binHz !== step) {
        history.data.fill(0);
        top = null;
        start = frame.startHz;
        step = frame.binHz;
      }
      if (!held || top === null) top = spectrumTop(db, top);
      const floor = top - RANGE_DB;
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, traceHeight + axisHeight);
      ctx.font = Math.round(10 * dpr) + 'px monospace';
      const intervals = width / dpr >= 420 ? 4 : 2;
      for (let i = 0; i <= intervals; i++) {
        const f = i / intervals;
        const x = Math.round(f * (width - 1));
        ctx.fillStyle = grid;
        ctx.fillRect(x, 0, 1, traceHeight);
        ctx.fillStyle = axis;
        ctx.textAlign = i === 0 ? 'left' : i === intervals ? 'right' : 'center';
        const hz = binToFrequency(f * (nbins - 1), frame);
        ctx.fillText(audioAxis ? String(Math.round(hz)) : (hz / 1000).toFixed(2), x,
          traceHeight + 14 * dpr);
      }
      ctx.strokeStyle = trace;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      for (let i = 0; i < nbins; i++) {
        const x = (width - 1) * i / Math.max(1, nbins - 1);
        ctx.lineTo(x, dBToY(db[i], floor, top, traceHeight - 1));
      }
      ctx.stroke();

      const { data } = history;
      const stride = width * 4;
      for (let x = 0; x < width; x++) {
        const bin = x / Math.max(1, width - 1) * (nbins - 1);
        const v = dBToIntensity(spectrumPixel(db, bin, floor), floor, top);
        data[4 * x] = (v - 0.58) * 750;
        data[4 * x + 1] = Math.min(290 * v * v, 610 * (1.3 - v));
        data[4 * x + 2] = 22 + Math.min(v * 325, (1 - v) * 420);
        // A brief hold bridges jitter. Dim it so it is distinct from a new FFT.
        data[4 * x + 3] = held ? 175 : 255;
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
        if (parsed) queue.push(tx ? txAudioFrame(parsed, lsb)
          : passbandFrame(parsed, frame.sampleRate, nativeRate, lsb), performance.now());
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
      const samples = tx ? new Float32Array(analyzer.fftSize) : null;
      const binHz = ac.sampleRate / analyzer.fftSize;
      const db = bins.subarray(0, Math.floor(4000 / binHz) + 1);
      const frame = { startHz: 0, binHz, db, nbins: db.length };
      readAudio = () => {
        analyzer.getFloatFrequencyData(bins);
        if (samples) {
          analyzer.getFloatTimeDomainData(samples);
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
        }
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
      const row = rowAt(now);
      if (row === previousRow) return;
      const elapsed = previousRow < 0 ? 1 : row - previousRow;
      previousRow = row;
      const sample = isAudio ? null : queue.take(now);
      const frame = readAudio?.() ?? sample?.frame;
      if (frame && !sample?.held) lastSignal = now;
      if (waiting.current) waiting.current.hidden = now - lastSignal < 750 && lastSignal > 0;
      if (!frame && Number.isNaN(start)) return;

      scroll(elapsed);
      if (!frame) {
        // Preserve the time gap instead of presenting a frozen live reading.
        ctx.clearRect(0, 0, canvas.width, traceHeight);
        ctx.putImageData(history, 0, traceHeight + axisHeight);
        if (now - lastSignal > 750) top = null;
        return;
      }
      if (peakLabel.current && now - lastPeak >= 200) {
        peakLabel.current.textContent = peak > 0 ? Math.round(20 * Math.log10(peak)) + ' dBFS' : '−∞ dBFS';
        lastPeak = now;
        peak = 0;
      }
      draw(frame, sample?.held ?? false);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      stop();
    };
  }, [kind, waterfallRows, lsb, nativeRate, audio, isAudio, tx, audioAxis, subscribe, subscribeBinary]);

  return (
    <figure className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-[color:var(--spectrum-background)]">
      <figcaption className={`flex items-center justify-between px-3 py-1 text-xs font-semibold ${tx ? 'text-[color:var(--spectrum-tx-label)]' : 'text-[color:var(--spectrum-caption)]'}`}>
        {label}
        {tx && isAudio && audio && <span ref={peakLabel} className="font-mono" />}
        <span className={tx ? 'font-mono' : 'font-mono text-[color:var(--spectrum-rx-label)]'}>{audioAxis ? 'Hz' : 'kHz'}</span>
      </figcaption>
      <canvas ref={canvasRef} role="img" aria-label={label} className="block w-full"
        style={{ height: TRACE + AXIS + waterfallRows }} />
      {tx && !isAudio && <div ref={waiting} className="absolute inset-x-0 top-1/2 text-center text-xs text-[color:var(--spectrum-muted)]">
        {t('waitingTx')}
      </div>}
      {isAudio && (!audio || suspended) && <div className="absolute inset-0 grid place-items-center px-4 text-center text-xs text-[color:var(--spectrum-muted)]">
        {!audio ? (tx ? t('noTxMic') : t('startAnalyzer')) : <button type="button" className="underline"
          onClick={() => void context.current?.resume()}>{t('resumeAnalyzer')}</button>}
      </div>}
    </figure>
  );
}
