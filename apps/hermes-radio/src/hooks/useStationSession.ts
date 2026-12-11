'use client';

import { useEffect } from 'react';
import { useAuth, useWebSocket } from '@hermes/shared-auth';

/**
 * useStationSession — routes to login when the station ends the session.
 *
 * The daemon closes the socket with 1008 when the session expires. The
 * WebSocket provider stops reconnecting and flags `sessionExpired`; here we
 * clear the local auth session, which the page's auth guard turns into a login
 * redirect. Audio teardown is already handled by `useRadioAudio` reacting to
 * the disconnect.
 */
export function useStationSession(): void {
  const { sessionExpired } = useWebSocket();
  const { logout } = useAuth();

  useEffect(() => {
    if (sessionExpired) {
      void logout();
    }
  }, [sessionExpired, logout]);
}
