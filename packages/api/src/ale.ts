import type { AleStateValue, AleEventKind } from './types';

/**
 * ALE constants and AMD (Automatic Message Display) helpers.
 *
 * Pure functions with no side effects — safe to use in both server (API route
 * handlers) and client (hooks, components) contexts.
 */

/** The 2G (PC-ALE, MIL-STD-188-141B Appendix A) link-layer states. */
export const ALE_STATES_2G: readonly AleStateValue[] = [
  'OFF',
  'IDLE',
  'SCANNING',
  'CALLING',
  'HANDSHAKE',
  'LINKED',
  'SOUNDING',
  'ERROR',
];

/**
 * The 4G-only (WALE, MIL-STD-188-141D Appendix G) link-layer states.
 *
 * 4G also reuses the shared `IDLE`, `CALLING`, `LINKED` and `SOUNDING` states
 * from {@link ALE_STATES_2G} while it holds the channel.
 */
export const ALE_STATES_4G: readonly AleStateValue[] = [
  'CAPTURED',
  'LBT',
  'WAITING',
  'RINGING',
  'CONFIRMING',
  'ANSWERING',
  'TERMINATING',
];

/** Every ALE link-layer state, across both generations. */
export const ALE_STATES: readonly AleStateValue[] = [...ALE_STATES_2G, ...ALE_STATES_4G];

/** Every ALE event kind. */
export const ALE_EVENT_KINDS: readonly AleEventKind[] = [
  'word',
  'state',
  'call',
  'linked',
  'terminated',
  'amd',
  'channel',
  'sounding',
  'wale_pdu',
];

/**
 * The ALE address pattern: 1–15 chars of `A-Z`, `0-9`, `@` and `?`.
 * Matches the daemon's `AleCallArgs.to` pattern `^[A-Z0-9@?]+$`.
 */
export const ALE_ADDRESS_RE = /^[A-Z0-9@?]+$/;

/** The maximum ALE address length (daemon `maxLength`). */
export const ALE_ADDRESS_MAX = 15;

/** The maximum AMD text length in characters (daemon `maxLength`). */
export const ALE_AMD_MAX = 90;

/**
 * The glyph used to render a character lost to a failed PDU. On the wire the
 * daemon reports such a character as `~`; {@link renderAmd} maps it to this
 * glyph for display only.
 */
export const ALE_LOST_CHAR = '·';

/** The result of {@link normalizeAmd}. */
export type NormalizeAmdResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

/**
 * Validate and normalize AMD text for sending over the air.
 *
 * Applies the daemon's expanded set (`0x20–0x5F`): the text is uppercased and
 * any character outside the set is rejected. A space (`0x20`) is the bottom of
 * that range and is kept as-is — it is a valid character, not something to
 * replace. The result is also limited to {@link ALE_AMD_MAX} characters.
 *
 * @example
 * normalizeAmd('hello world')   // => { ok: true, value: 'HELLO WORLD' }
 * normalizeAmd('café')          // => { ok: false, error: "character 'É' … not in the ALE charset" }
 */
export function normalizeAmd(text: string): NormalizeAmdResult {
  const upper = text.toUpperCase();

  for (const ch of upper) {
    const code = ch.charCodeAt(0);
    if (code < 0x20 || code > 0x5f) {
      const hex = code.toString(16).toUpperCase().padStart(4, '0');
      return {
        ok: false,
        error: `character '${ch}' (U+${hex}) is not in the ALE charset`,
      };
    }
  }

  if (upper.length > ALE_AMD_MAX) {
    return {
      ok: false,
      error: `AMD text must be at most ${ALE_AMD_MAX} characters`,
    };
  }

  return { ok: true, value: upper };
}

/**
 * Render received AMD text for plain-text display.
 *
 * Maps each `~` (a character lost to a failed PDU) to {@link ALE_LOST_CHAR}.
 * This is a display-only transform — never apply it to text before sending.
 * The result is plain text and must be rendered as such (no HTML), since AMD
 * came over the air and is untrusted.
 *
 * @example
 * renderAmd('HELLO~WORLD') // => 'HELLO·WORLD'
 * renderAmd(null)          // => ''
 */
export function renderAmd(text: string | null | undefined): string {
  if (text == null) return '';
  return text.replace(/~/g, ALE_LOST_CHAR);
}
