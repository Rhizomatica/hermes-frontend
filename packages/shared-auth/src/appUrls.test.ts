import { afterEach, describe, expect, it, vi } from 'vitest';
import { wsUrl } from './appUrls';

afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState({}, '', '/');
});

describe('wsUrl', () => {
  it('derives the same-origin /ws path in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_WS_URL', 'ws://localhost:8082/api/v2/ws');

    expect(wsUrl()).toBe('ws://localhost:3000/ws');
  });

  it('uses the dev proxy URL in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_WS_URL', 'ws://localhost:8082/api/v2/ws');

    expect(wsUrl()).toBe('ws://localhost:8082/api/v2/ws');
  });

  it('falls back to the derived path when the dev URL is blank', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_WS_URL', '   ');

    expect(wsUrl()).toBe('ws://localhost:3000/ws');
  });
});
