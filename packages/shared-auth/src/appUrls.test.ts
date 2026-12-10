import { afterEach, describe, expect, it, vi } from 'vitest';
import { appUrl, wsUrl } from './appUrls';

afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState({}, '', '/');
});

describe('appUrl', () => {
  it('derives sibling origins from the reserved app ports', () => {
    expect(appUrl('shell', '/login')).toBe('http://localhost:4000/login');
    expect(appUrl('radio')).toBe('http://localhost:4003/');
  });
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
