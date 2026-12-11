import { describe, expect, it } from 'vitest';
import { formatFrequency, formatSMeter, parseFrequencyInput, splitFrequency } from './radioFormat';

describe('formatFrequency', () => {
  it('groups MHz, kHz and Hz', () => {
    expect(formatFrequency(7_100_000)).toBe('7.100.000');
    expect(formatFrequency(14_074_000)).toBe('14.074.000');
    expect(formatFrequency(0)).toBe('0.000.000');
  });

  it('renders an em dash for missing values', () => {
    expect(formatFrequency(null)).toBe('—');
    expect(formatFrequency(undefined)).toBe('—');
  });
});

describe('splitFrequency', () => {
  it('splits the prominent MHz.kHz part from the fine Hz part', () => {
    expect(splitFrequency(7_100_000)).toEqual({ main: '7.100', fine: '000' });
    expect(splitFrequency(14_074_123)).toEqual({ main: '14.074', fine: '123' });
  });

  it('returns null for missing values', () => {
    expect(splitFrequency(null)).toBeNull();
    expect(splitFrequency(undefined)).toBeNull();
  });
});

describe('parseFrequencyInput', () => {
  it('accepts Hz, kHz and MHz with or without a suffix', () => {
    expect(parseFrequencyInput('7100000')).toBe(7_100_000);
    expect(parseFrequencyInput('7100')).toBe(7_100_000);
    expect(parseFrequencyInput('7.1')).toBe(7_100_000);
    expect(parseFrequencyInput('7100 khz')).toBe(7_100_000);
    expect(parseFrequencyInput('7.1mhz')).toBe(7_100_000);
    expect(parseFrequencyInput('7100000hz')).toBe(7_100_000);
  });

  it('rejects invalid input', () => {
    for (const text of ['', '   ', 'abc', '7.1.2', '-7100', '0']) {
      expect(parseFrequencyInput(text)).toBeNull();
    }
  });
});

describe('formatSMeter', () => {
  it('maps dB relative to S9 to S units', () => {
    expect(formatSMeter(-73)).toBe('S1');
    expect(formatSMeter(0)).toBe('S9+0');
    expect(formatSMeter(12)).toBe('S9+12');
    expect(formatSMeter(-6)).toBe('S8');
    expect(formatSMeter(-60)).toBe('S1');
    expect(formatSMeter(null)).toBe('—');
  });
});
