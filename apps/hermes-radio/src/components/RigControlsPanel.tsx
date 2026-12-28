'use client';

import { useTranslations } from 'next-intl';
import { SlidersHorizontal } from 'lucide-react';
import { useWebSocket, type WebSocketState } from '@hermes/shared-auth';
import { ErrorBanner, LoadingSpinner } from '@hermes/ui';
import { useRigControls } from '@/hooks/useRigControls';
import ControlsSheet from './ControlsSheet';

export interface RigControlsPanelProps {
  /** `sendCommand` from `useRadio`, used for `rig.get`/`rig.set`/`rig.watch`. */
  send: (cmd: string, args?: unknown) => Promise<unknown>;
  connectionState: WebSocketState;
  /** The operator's role from `hello`; `readonly` cannot probe or set. */
  role: string | null;
  /** Disable the widgets (readonly, disconnected, or no radio state yet). */
  disabled?: boolean;
}

/**
 * RigControlsPanel — the operating page's rig-control section. Discovers the
 * rig's controls over the existing daemon surface and renders the
 * ControlsSheet (core controls first, the rest behind "More controls").
 * Renders nothing when the rig exposes no controls or while idle.
 *
 * @example
 * <RigControlsPanel send={send} connectionState={connectionState} role={role} disabled={disabled} />
 */
export default function RigControlsPanel({
  send,
  connectionState,
  role,
  disabled = false,
}: RigControlsPanelProps) {
  const t = useTranslations('radio');
  const { subscribe } = useWebSocket();
  const enabled = connectionState === 'connected' && role !== 'readonly';
  const rig = useRigControls({ send, subscribe, connectionState, enabled });

  const controls = rig.controls.filter(control => control.name !== 'RFPOWER');
  if (!rig.loading && rig.error === null && controls.length === 0) return null;

  return (
    <section aria-label={t('rigControls')} className="space-y-2">
      <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        {t('rigControls')}
      </h2>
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
