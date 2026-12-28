import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { hermesGet } from '@hermes/api';
import { GET } from './route';

vi.mock('@hermes/api', () => ({ hermesGet: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it('uses the configured station identity after verifying a session on older daemons', async () => {
  vi.stubEnv('HERMES_STATION_NAME', 'TEST-2');
  vi.mocked(hermesGet).mockResolvedValueOnce({ status: 404, data: {} })
    .mockResolvedValueOnce({ status: 200, data: {} });
  const result = await GET(new NextRequest('https://localhost/api/system'));
  expect(hermesGet).toHaveBeenLastCalledWith('/api/v2/session', undefined, undefined);
  expect(await result.json()).toMatchObject({ uucp_name: 'TEST-2' });
});

it('does not disclose station identity when the legacy session check fails', async () => {
  vi.stubEnv('HERMES_STATION_NAME', 'TEST-2');
  vi.mocked(hermesGet).mockResolvedValueOnce({ status: 404, data: {} })
    .mockResolvedValueOnce({ status: 401, data: {} });
  const result = await GET(new NextRequest('https://localhost/api/system'));
  expect(result.status).toBe(401);
  expect(await result.json()).toEqual({});
});
