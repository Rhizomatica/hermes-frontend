'use client';

import { useTranslations } from 'next-intl';
import { Modal } from '@hermes/ui';
import type { UseRigControlsResult } from '@/hooks/useRigControls';
import RigControlsPanel from './RigControlsPanel';

interface RigControlsModalProps {
  /** The lifted `useRigControls` result owned by the page. */
  rig: UseRigControlsResult;
  /** Disable the widgets (readonly, disconnected, or no radio state yet). */
  disabled?: boolean;
  open: boolean;
  onClose: () => void;
}

/**
 * RigControlsModal — the rig's secondary controls, organised in a modal so
 * the operating page's always-visible surface stays uncluttered. The promoted
 * levels (RFPOWER/AF/RF) stay in the levels strip; everything else lives here.
 *
 * @example
 * <RigControlsModal rig={rig} disabled={disabled} open={open} onClose={close} />
 */
export default function RigControlsModal({ rig, disabled = false, open, onClose }: RigControlsModalProps) {
  const t = useTranslations('radio');
  const tc = useTranslations('common');

  return (
    <Modal open={open} title={t('rigControls')} closeLabel={tc('close')} size="lg" onClose={onClose}>
      <RigControlsPanel rig={rig} disabled={disabled} />
    </Modal>
  );
}
