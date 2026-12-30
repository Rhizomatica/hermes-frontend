import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { UseRigControlsResult } from '@/hooks/useRigControls';
import RigControlsModal from './RigControlsModal';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@hermes/ui', () => ({ Modal: () => null }));
vi.mock('./RigControlsPanel', () => ({ default: () => null }));

it('reads the remaining controls when discovery finishes with the dialog open', () => {
  const readRemaining = vi.fn();
  const rig: UseRigControlsResult = {
    controls: [], loading: true, unsupported: false, error: null,
    set: vi.fn(), commit: vi.fn(), clearError: vi.fn(), readRemaining,
  };
  const dialog = (loading: boolean) => (
    <RigControlsModal rig={{ ...rig, loading }} open onClose={vi.fn()} />
  );
  const { rerender } = render(dialog(true));
  expect(readRemaining).not.toHaveBeenCalled();
  rerender(dialog(false));
  expect(readRemaining).toHaveBeenCalledTimes(1);
  rerender(dialog(true));
  rerender(dialog(false));
  expect(readRemaining).toHaveBeenCalledTimes(2);
});
