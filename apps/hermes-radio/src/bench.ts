import type { RadioState } from '@hermes/api';

// Opt-in UI interlock for the local dummy-load station. This never changes
// the radio settings and does not replace the station's hardware protection.
export const bench = process.env.NEXT_PUBLIC_RADIO_BENCH === 'true';

export function benchReady(state: RadioState | null) {
  return !!state && state.backend === 'sbitx' && state.active_profile === 0 &&
    state.frequency_hz === 6978000 && state.mode === 'LSB' && !state.digital_voice &&
    state.power != null && state.power > 0 && state.power <= 5 && !state.protection &&
    (!state.tx || (state.fwd_w != null && state.fwd_w < 10 && state.swr != null && state.swr < 2));
}
