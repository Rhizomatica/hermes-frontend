import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from './route';

const api = vi.hoisted(() => ({
  hermesGet: vi.fn(),
  mockGps: vi.fn(),
}));

vi.mock('@hermes/api', () => api);

beforeEach(() => {
  api.hermesGet.mockReset();
  api.mockGps.mockReset();
});

describe('GET /api/gps', () => {
  it('returns the shared fixture in mock mode without calling the daemon', async () => {
    vi.stubEnv('NEXT_PUBLIC_MOCK_GPS', 'true');
    api.mockGps.mockReturnValue({ fix: '3d', latitude: -23.55, longitude: -46.63 });
    const request = new NextRequest('http://localhost/api/gps');

    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      fix: '3d',
      latitude: -23.55,
      longitude: -46.63,
    });
    expect(api.hermesGet).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it('forwards auth and returns the daemon position', async () => {
    const gps = { fix: '3d', latitude: -30.03, longitude: -51.21, settings: {} };
    api.hermesGet.mockResolvedValue({ data: gps, status: 200 });
    const request = new NextRequest('http://localhost/api/gps', {
      headers: { cookie: 'hermes_session=t', authorization: 'Bearer t' },
    });

    const response = await GET(request);

    expect(api.hermesGet).toHaveBeenCalledWith(
      '/api/v2/gps',
      'hermes_session=t',
      'Bearer t',
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(gps);
  });

  it('returns the daemon error unchanged', async () => {
    api.hermesGet.mockResolvedValue({
      data: { code: 'unavailable', title: 'Unavailable' },
      status: 503,
    });
    const request = new NextRequest('http://localhost/api/gps');

    const response = await GET(request);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'unavailable', title: 'Unavailable' });
  });
});
