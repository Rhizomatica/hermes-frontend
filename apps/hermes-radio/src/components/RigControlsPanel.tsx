'use client';

import { useTranslations } from 'next-intl';
import { ErrorBanner, LoadingSpinner } from '@hermes/ui';
import type { UseRigControlsResult } from '@/hooks/useRigControls';
import ControlsSheet from './ControlsSheet';

export interface RigControlsPanelProps {
  /** The lifted `useRigControls` result owned by the page. */
  rig: UseRigControlsResult;
  /** Disable the widgets (readonly, disconnected, or no radio state yet). */
  disabled?: boolean;
}

/** Controls promoted to the always-visible levels strip. */
const PROMOTED = new Set(['RFPOWER', 'AF', 'RF']);

/**
 * RigControlsPanel — the operating page's secondary rig-control section. Renders
 * the ControlsSheet (core controls first, the rest behind "More controls") for
 * everything except RFPOWER (drive), AF (station volume) and RF (receive gain),
 * which live in the levels strip. Renders nothing when the rig exposes no
 * remaining controls or while idle.
 *
 * @example
 * <RigControlsPanel rig={rig} disabled={disabled} />
 */
export default function RigControlsPanel({ rig, disabled = false }: RigControlsPanelProps) {
  const t = useTranslations('radio');

  const controls = rig.controls.filter((control) => !PROMOTED.has(control.name));
  if (!rig.loading && rig.error === null && controls.length === 0) return null;

  return (
    <section aria-label={t('rigControls')} className="space-y-2">
      {rig.error && <ErrorBanner message={rig.error} />}
      {rig.loading && (
        <div className="flex justify-center py-2">
          <LoadingSpinner label={t('loading')} />
        </div>
      )}
      {!rig.loading && controls.length > 0 && (
        <ControlsSheet
          controls={controls}
          disabled={disabled}
          onSet={rig.set}
          onCommit={rig.commit}
        />
      )}
    </section>
  );
}
