/**
 * Spectrum binary-frame parsing and drawing math.
 *
 * The daemon sends spectrum frames as `hermes.v1` binary frames: a 12-byte
 * little-endian header (parsed once by `@hermes/shared-auth` into
 * `WsBinaryFrame`) followed by a payload of `u16 nbins`, `f32 start_hz`,
 * `f32 bin_hz` and `nbins` × `f32` dB. The bins are RF-ascending, so
 * `start_hz` is already the lowest RF frequency of the span — LSB comes
 * pre-flipped by the daemon (dial − span), USB starts at the dial.
 */

export interface SpectrumFrame {
  nbins: number;
  /** Lowest RF frequency in Hz (bin 0). */
  startHz: number;
  /** Frequency width of one bin in Hz. */
  binHz: number;
  /** Per-bin power in dB, RF-ascending. */
  db: Float32Array;
}

/** Default display range for HF spectrum dB values. */
export const SPECTRUM_MIN_DB = -120;
export const SPECTRUM_MAX_DB = -20;

/** Payload prefix: u16 nbins + f32 start_hz + f32 bin_hz. */
const PREFIX_BYTES = 2 + 4 + 4;

/**
 * Parse a spectrum payload (the bytes after the shared 12-byte header).
 * Returns null for a truncated or empty payload so the renderer can drop it.
 */
export function parseSpectrumPayload(payload: ArrayBuffer): SpectrumFrame | null {
  if (payload.byteLength < PREFIX_BYTES) return null;

  const view = new DataView(payload);
  const nbins = view.getUint16(0, true);
  const startHz = view.getFloat32(2, true);
  const binHz = view.getFloat32(6, true);

  if (nbins === 0 || !Number.isFinite(binHz) || binHz <= 0) return null;
  if (payload.byteLength < PREFIX_BYTES + nbins * 4) return null;

  const db = new Float32Array(nbins);
  for (let i = 0; i < nbins; i++) {
    db[i] = view.getFloat32(PREFIX_BYTES + i * 4, true);
  }
  return { nbins, startHz, binHz, db };
}

/** The RF frequency (Hz) of a bin index. */
export function binToFrequency(bin: number, frame: SpectrumFrame): number {
  return frame.startHz + bin * frame.binHz;
}

/** Map a bin index to a horizontal pixel coordinate (0..width). */
export function binToX(bin: number, nbins: number, width: number): number {
  if (nbins <= 0) return 0;
  return (bin / nbins) * width;
}

/** Map a dB value to a vertical pixel coordinate (0 at maxDb, height at minDb). */
export function dBToY(db: number, minDb: number, maxDb: number, height: number): number {
  const range = maxDb - minDb;
  if (range <= 0) return 0;
  const clamped = Math.min(maxDb, Math.max(minDb, db));
  return ((maxDb - clamped) / range) * height;
}

/** Map a dB value to a 0..1 intensity for a waterfall color. */
export function dBToIntensity(db: number, minDb: number, maxDb: number): number {
  const range = maxDb - minDb;
  if (range <= 0) return 0;
  return Math.min(1, Math.max(0, (db - minDb) / range));
}

/** The embedded sBitx can feed its native speaker clock into the FFT while
 * advertising the lower configured ring rate. Use the station override only
 * on that path. LSB data is already reversed, with DC in the last bin. */
export function passbandFrame(
  frame: SpectrumFrame, sampleRate: number, nativeRate: number, lsb: boolean,
): SpectrumFrame {
  const scale = nativeRate > 0 && sampleRate > 0 ? nativeRate / sampleRate : 1;
  const binHz = frame.binHz * scale;
  const startHz = lsb
    ? frame.startHz + frame.nbins * frame.binHz - (frame.nbins - 1) * binHz
    : frame.startHz;
  return { ...frame, startHz, binHz };
}

/** Radiod reports unnormalised FFT power, which can exceed 0 dB. The
 * browser analyser reports dBFS. Track the upper edge independently. */
export function spectrumTop(db: Float32Array, previous: number | null): number {
  let peak = -120;
  for (const sample of db) {
    if (Number.isFinite(sample)) peak = Math.max(peak, sample);
  }
  const target = Math.max(-55, peak + 4);
  if (previous == null || target > previous) return target;
  return Math.max(target, previous - 0.3);
}

/** The TX tap carries transmitter input audio. Undo the station's LSB
 * display reversal to compare it with the microphone on an audio Hz axis. */
export function txAudioFrame(frame: SpectrumFrame, lsb: boolean): SpectrumFrame {
  return { ...frame, startHz: 0, db: lsb ? frame.db.slice().reverse() : frame.db };
}

/** One shared time grid for the local analyser and network spectrum.
 * Advance by elapsed time, even if a browser paint or RF packet is late. */
export const ROW_MS = 50;
export const rowAt = (timeMs: number) => Math.floor(timeMs / ROW_MS);

/** The socket can deliver several FFTs between paints. Keep a short FIFO
 * instead of overwriting all but the last. Bound both lag and memory. */
export class SpectrumQueue {
  private pending: { frame: SpectrumFrame; at: number }[] = [];
  private last?: { frame: SpectrumFrame; at: number };

  push(frame: SpectrumFrame, at: number) {
    const previous = this.pending[this.pending.length - 1] ?? this.last;
    if (previous && (previous.frame.startHz !== frame.startHz ||
        previous.frame.binHz !== frame.binHz || previous.frame.nbins !== frame.nbins)) {
      this.pending.length = 0;
      this.last = undefined;
    }
    if (this.pending.length === 3) this.pending.shift();
    this.pending.push({ frame, at });
  }

  take(now: number) {
    while (this.pending.length && now - this.pending[0].at > 3 * ROW_MS) this.pending.shift();
    const next = this.pending.shift();
    if (next) this.last = next;
    // A held row is visually distinct. Allow for a high-latency VPN,
    // but never keep drawing a stalled stream indefinitely.
    if (!this.last || now - this.last.at > 6 * ROW_MS) return null;
    return { frame: this.last.frame, held: !next };
  }
}

/** Interpolate between measured bins instead of painting rectangular
 * blocks. Preserve the two endpoints and the analyser's silence floor. */
export function spectrumPixel(db: Float32Array, position: number, floor: number) {
  const i = Math.floor(position);
  const a = Math.max(floor, db[i]);
  if (i >= db.length - 1) return a;
  return a + (Math.max(floor, db[i + 1]) - a) * (position - i);
}
