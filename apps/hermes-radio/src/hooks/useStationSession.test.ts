import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  sessionExpired: false,
  logout: vi.fn(),
}));

vi.mock('@hermes/shared-auth', () => ({
  useWebSocket: () => ({ sessionExpired: mocks.sessionExpired }),
  useAuth: () => ({ logout: mocks.logout }),
}));

import { useStationSession } from './useStationSession';

beforeEach(() => {
  mocks.sessionExpired = false;
  mocks.logout.mockClear();
});

describe('useStationSession', () => {
  it('does nothing while the session is alive', () => {
    renderHook(() => useStationSession());
    expect(mocks.logout).not.toHaveBeenCalled();
  });

  it('logs out when the session expires', () => {
    mocks.sessionExpired = true;
    renderHook(() => useStationSession());
    expect(mocks.logout).toHaveBeenCalledTimes(1);
  });
});
