import { describe, expect, it } from 'vitest';
import {
  binToFrequency,
  binToX,
  dBToIntensity,
  dBToY,
  parseSpectrumPayload,
  passbandFrame, spectrumTop, txAudioFrame,
  SPECTRUM_MAX_DB,
  SPECTRUM_MIN_DB,
} from './spectrum';

/** Build a little-endian spectrum payload. */
function payload(nbins: number, startHz: number, binHz: number, dBs: number[]): ArrayBuffer {
  const buffer = new ArrayBuffer(2 + 4 + 4 + nbins * 4);
  const view = new DataView(buffer);
  view.setUint16(0, nbins, true);
  view.setFloat32(2, startHz, true);
  view.setFloat32(6, binHz, true);
  dBs.forEach((db, i) => view.setFloat32(10 + i * 4, db, true));
  return buffer;
}

describe('parseSpectrumPayload', () => {
  it('parses nbins, start_hz, bin_hz and the dB bins', () => {
    const frame = parseSpectrumPayload(payload(3, 7_100_000, 48, [-50, -60, -70]));
    expect(frame).not.toBeNull();
    expect(frame?.nbins).toBe(3);
    expect(frame?.startHz).toBe(7_100_000);
    expect(frame?.binHz).toBe(48);
    expect(Array.from(frame?.db ?? [])).toEqual([-50, -60, -70]);
  });

  it('returns null for a truncated payload', () => {
    const short = new ArrayBuffer(2 + 4); // missing bin_hz and bins
    expect(parseSpectrumPayload(short)).toBeNull();
  });

  it('returns null when the declared bins do not fit', () => {
    const buffer = new ArrayBuffer(2 + 4 + 4 + 4); // claims 3 bins, has 1
    const view = new DataView(buffer);
    view.setUint16(0, 3, true);
    view.setFloat32(2, 1, true);
    view.setFloat32(6, 1, true);
    expect(parseSpectrumPayload(buffer)).toBeNull();
  });

  it('returns null for zero bins or a non-positive bin_hz', () => {
    expect(parseSpectrumPayload(payload(0, 1, 1, []))).toBeNull();
    const bad = payload(2, 1, 0, [1, 2]);
    expect(parseSpectrumPayload(bad)).toBeNull();
  });
});

describe('binToFrequency', () => {
  const frame = { nbins: 10, startHz: 7_100_000, binHz: 48, db: new Float32Array() };
  it('maps bin 0 to start_hz and scales linearly', () => {
    expect(binToFrequency(0, frame)).toBe(7_100_000);
    expect(binToFrequency(2, frame)).toBe(7_100_096);
  });
});

describe('binToX', () => {
  it('spreads bins evenly across the width', () => {
    expect(binToX(0, 4, 100)).toBe(0);
    expect(binToX(2, 4, 100)).toBe(50);
    expect(binToX(4, 4, 100)).toBe(100);
  });

  it('returns 0 when there are no bins', () => {
    expect(binToX(1, 0, 100)).toBe(0);
  });
});

describe('dBToY', () => {
  it('maps maxDb to 0 and minDb to height', () => {
    expect(dBToY(SPECTRUM_MAX_DB, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB, 100)).toBe(0);
    expect(dBToY(SPECTRUM_MIN_DB, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB, 100)).toBe(100);
  });

  it('clamps out-of-range values', () => {
    expect(dBToY(0, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB, 100)).toBe(0);
    expect(dBToY(-200, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB, 100)).toBe(100);
  });

  it('returns 0 for a zero range', () => {
    expect(dBToY(-50, 0, 0, 100)).toBe(0);
  });
});

describe('dBToIntensity', () => {
  it('normalizes dB to 0..1 and clamps', () => {
    expect(dBToIntensity(SPECTRUM_MIN_DB, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB)).toBe(0);
    expect(dBToIntensity(SPECTRUM_MAX_DB, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB)).toBe(1);
    expect(dBToIntensity(0, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB)).toBe(1);
    expect(dBToIntensity(-200, SPECTRUM_MIN_DB, SPECTRUM_MAX_DB)).toBe(0);
  });

  it('returns 0 for a zero range', () => {
    expect(dBToIntensity(-50, 0, 0)).toBe(0);
  });
});

describe('passband scaling', () => {
  const frame = { startHz: 6975000, nbins: 128, binHz: 23.4375, db: new Float32Array(128) };
  it('keeps DC on the dial and maps LSB audio below it at the native clock', () => {
    const rf = passbandFrame(frame, 48000, 96000, true);
    expect(binToFrequency(127, rf)).toBe(6978000);
    expect(binToFrequency(127 - 32, rf)).toBe(6976500);
  });
  it('leaves USB metadata alone without an override', () => {
    expect(passbandFrame(frame, 48000, 0, false)).toEqual(frame);
  });
  it('tracks positive FFT peaks and does not magnify silence', () => {
    expect(spectrumTop(new Float32Array([-70, 4, 18]), null)).toBe(22);
    expect(spectrumTop(new Float32Array([-Infinity, -120]), null)).toBe(-55);
  });
});

it('compares TX input with mic audio in Hz even on LSB', () => {
  const frame = { startHz: 6975000, nbins: 3, binHz: 25, db: new Float32Array([3, 2, 1]) };
  expect(txAudioFrame(frame, true)).toEqual({ ...frame, startHz: 0, db: new Float32Array([1, 2, 3]) });
  expect(txAudioFrame(frame, false)).toEqual({ ...frame, startHz: 0 });
  expect(frame.db[0]).toBe(3);
});
