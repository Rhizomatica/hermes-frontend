import { useEffect, useState } from 'react';
import type { RadioState, TxMeter } from '@hermes/api';

// Same freshness window as radiod. age_ms already includes time at the station.
const MAX_AGE_MS = 300;
const unavailable = { forward: '— W', reflected: '— W', swr: '—' };

function watts(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value >= 0 ? `${value.toFixed(1)} W` : '— W';
}

function ratio(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value >= 1 ? value.toFixed(1) : '—';
}

/** The bridge estimate is diagnostic only. Never infer SWR from detector counts. */
function forwardPower(backend: RadioState['backend'], meter: TxMeter) {
  if (!meter.fwd_valid || meter.fwd_w == null || meter.fwd_unit !== 'W') return unavailable.forward;
  const bridge = meter.bridge;
  const mw = bridge?.fwd_mw;
  if (backend === 'sbitx' && bridge && bridge.compensation > 0 &&
      meter.fwd_w >= 0 && meter.fwd_w < 1 &&
      mw != null && Number.isSafeInteger(mw) && mw > 0 && mw < 1000) {
    return `≈${mw} mW`;
  }
  return watts(meter.fwd_w);
}

export function useTxReadings(state: RadioState | null) {
  const meter = state?.tx ? state.tx_meter : undefined;
  const [expired, setExpired] = useState<TxMeter>();
  const age = meter?.age_ms;
  const remaining = age != null && Number.isFinite(age) && age >= 0 ? MAX_AGE_MS - age : 0;

  // Unrelated topic deltas retain the same poll object and cannot extend its life.
  useEffect(() => {
    if (!meter?.fresh || remaining <= 0) return;
    const timer = setTimeout(() => setExpired(meter), remaining);
    return () => clearTimeout(timer);
  }, [meter, remaining]);

  if (!state?.tx) return unavailable;
  if (meter === undefined) {
    // Older daemons only publish the three top-level readings.
    return { forward: watts(state.fwd_w), reflected: watts(state.ref_w), swr: ratio(state.swr) };
  }
  if (!meter?.tx || !meter.tx_valid || !meter.fresh || remaining <= 0 || meter === expired) {
    return unavailable;
  }

  return {
    forward: forwardPower(state.backend, meter),
    reflected: meter.valid ? watts(state.ref_w) : unavailable.reflected,
    swr: meter.swr_valid ? ratio(meter.swr) : unavailable.swr,
  };
}
