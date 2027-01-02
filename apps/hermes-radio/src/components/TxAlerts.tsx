import type { RadioState } from '@hermes/api';
import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** The daemon owns the alert lifetime. Neither warning changes PTT or protection. */
export default function TxAlerts({ state }: { state: RadioState }) {
  const t = useTranslations('radio');
  if (!state.power_alert && !state.meter_alert) return null;

  return (
    <div role="alert" className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning-soft px-2 py-1 text-sm leading-tight text-warning">
      <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        <strong>{state.tx ? t('activeTx') : t('lastTx')}</strong>
        {state.power_alert && <> · {t('powerAlert')}</>}
        {state.meter_alert && <> · {t('meterAlert')}</>}
      </span>
    </div>
  );
}
