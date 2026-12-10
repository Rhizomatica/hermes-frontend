/**
 * Format a frequency in Hz as `MHz.kHz.Hz` (e.g. 7_100_000 -> "7.100.000").
 * Returns an em dash for missing or invalid values.
 */
export function formatFrequency(hz: number | null | undefined): string {
  if (hz == null || !Number.isFinite(hz) || hz < 0) return '—';
  const value = Math.round(hz);
  const mhz = Math.floor(value / 1_000_000);
  const khz = Math.floor((value % 1_000_000) / 1_000);
  const rest = value % 1_000;
  return `${mhz}.${String(khz).padStart(3, '0')}.${String(rest).padStart(3, '0')}`;
}

/**
 * Parse direct frequency entry. Accepts Hz ("7100000"), kHz ("7100") or MHz
 * ("7.1"), and an explicit `hz`/`khz`/`mhz` suffix. Returns null when invalid.
 */
export function parseFrequencyInput(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/[\s_]/g, '');
  if (!text) return null;

  const match = text.match(/^(\d+(?:\.\d+)?)(hz|khz|mhz)?$/);
  if (!match) return null;

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;

  const unit = match[2];
  if (unit === 'hz') return Math.round(value);
  if (unit === 'khz') return Math.round(value * 1_000);
  if (unit === 'mhz') return Math.round(value * 1_000_000);

  // No suffix: small numbers are MHz, medium are kHz, large are Hz.
  if (value < 1_000) return Math.round(value * 1_000_000);
  if (value < 100_000) return Math.round(value * 1_000);
  return Math.round(value);
}

/**
 * Map `s_meter_db` (dB relative to S9) to an S-unit readout.
 * 6 dB per S unit; S9 is 0 dB, above it is shown as S9+n.
 */
export function formatSMeter(db: number | null | undefined): string {
  if (db == null || !Number.isFinite(db)) return '—';
  if (db >= 0) return `S9+${Math.round(db)}`;
  const sUnit = Math.max(1, 9 + Math.round(db / 6));
  return `S${sUnit}`;
}
