import { describe, it, expect } from 'vitest';
import {
  ALE_STATES_2G,
  ALE_STATES_4G,
  ALE_STATES,
  ALE_EVENT_KINDS,
  ALE_ADDRESS_RE,
  ALE_ADDRESS_MAX,
  ALE_AMD_MAX,
  ALE_LOST_CHAR,
  normalizeAmd,
  renderAmd,
} from './ale';

describe('ALE state constants', () => {
  it('covers the 2G states', () => {
    expect(ALE_STATES_2G).toEqual([
      'OFF',
      'IDLE',
      'SCANNING',
      'CALLING',
      'HANDSHAKE',
      'LINKED',
      'SOUNDING',
      'ERROR',
    ]);
  });

  it('covers the 4G-only states', () => {
    expect(ALE_STATES_4G).toEqual([
      'CAPTURED',
      'LBT',
      'WAITING',
      'RINGING',
      'CONFIRMING',
      'ANSWERING',
      'TERMINATING',
    ]);
  });

  it('is the union of both generations without duplicates', () => {
    expect(ALE_STATES.length).toBe(ALE_STATES_2G.length + ALE_STATES_4G.length);
    expect(new Set(ALE_STATES).size).toBe(ALE_STATES.length);
    for (const state of ALE_STATES_2G) expect(ALE_STATES).toContain(state);
    for (const state of ALE_STATES_4G) expect(ALE_STATES).toContain(state);
  });
});

describe('ALE_EVENT_KINDS', () => {
  it('includes the shared and 4G-only kinds', () => {
    expect(ALE_EVENT_KINDS).toContain('word');
    expect(ALE_EVENT_KINDS).toContain('wale_pdu');
    expect(ALE_EVENT_KINDS).toContain('sounding');
  });

  it('has no duplicates', () => {
    expect(new Set(ALE_EVENT_KINDS).size).toBe(ALE_EVENT_KINDS.length);
  });
});

describe('ALE_ADDRESS_RE', () => {
  it('accepts a valid address', () => {
    expect(ALE_ADDRESS_RE.test('PU2UIT3')).toBe(true);
  });

  it('accepts the @ and ? characters', () => {
    expect(ALE_ADDRESS_RE.test('A@B?C')).toBe(true);
  });

  it('rejects lowercase, spaces and punctuation', () => {
    expect(ALE_ADDRESS_RE.test('pu2uit3')).toBe(false);
    expect(ALE_ADDRESS_RE.test('PU2 UIT3')).toBe(false);
    expect(ALE_ADDRESS_RE.test('PU2-UIT3')).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(ALE_ADDRESS_RE.test('')).toBe(false);
  });
});

describe('ALE limits', () => {
  it('exposes the documented maxima', () => {
    expect(ALE_ADDRESS_MAX).toBe(15);
    expect(ALE_AMD_MAX).toBe(90);
  });
});

describe('normalizeAmd', () => {
  it('uppercases the text', () => {
    expect(normalizeAmd('hello')).toEqual({ ok: true, value: 'HELLO' });
  });

  it('keeps spaces as-is (a space is a valid 0x20 character)', () => {
    expect(normalizeAmd('hello world')).toEqual({ ok: true, value: 'HELLO WORLD' });
  });

  it('keeps digits and punctuation in the expanded set', () => {
    expect(normalizeAmd('cq 123!@#$%^&*')).toEqual({
      ok: true,
      value: 'CQ 123!@#$%^&*',
    });
  });

  it('keeps HERMES handoff tokens (^D, ^V) and spaces', () => {
    expect(normalizeAmd('^D see you')).toEqual({ ok: true, value: '^D SEE YOU' });
  });

  it('rejects a character outside the expanded set (accented)', () => {
    const result = normalizeAmd('café');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('U+00C9');
    }
  });

  it('rejects a character below 0x20 (control char)', () => {
    const result = normalizeAmd('a\tb');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('U+0009');
    }
  });

  it('rejects text longer than the maximum', () => {
    const result = normalizeAmd('A'.repeat(ALE_AMD_MAX + 1));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain(String(ALE_AMD_MAX));
    }
  });

  it('accepts exactly the maximum length', () => {
    const result = normalizeAmd('A'.repeat(ALE_AMD_MAX));
    expect(result).toEqual({ ok: true, value: 'A'.repeat(ALE_AMD_MAX) });
  });

  it('accepts the empty string', () => {
    expect(normalizeAmd('')).toEqual({ ok: true, value: '' });
  });
});

describe('renderAmd', () => {
  it('replaces lost-character markers with the visible glyph', () => {
    expect(renderAmd('HELLO~WORLD')).toBe(`HELLO${ALE_LOST_CHAR}WORLD`);
  });

  it('replaces every marker', () => {
    expect(renderAmd('~A~')).toBe(`${ALE_LOST_CHAR}A${ALE_LOST_CHAR}`);
  });

  it('leaves text without markers unchanged', () => {
    expect(renderAmd('HELLO WORLD')).toBe('HELLO WORLD');
  });

  it('returns an empty string for null and undefined', () => {
    expect(renderAmd(null)).toBe('');
    expect(renderAmd(undefined)).toBe('');
  });

  it('returns an empty string for an empty string', () => {
    expect(renderAmd('')).toBe('');
  });
});
