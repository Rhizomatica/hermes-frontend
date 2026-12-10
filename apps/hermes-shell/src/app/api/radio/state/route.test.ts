import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from './route';

const api = vi.hoisted(() => ({
  getRadioState: vi.fn(),
}));

vi.mock('@hermes/api', () => api);

beforeEach(() => {
  api.getRadioState.mockReset();
});

describe('GET /api/radio/state', () => {
  it('forwards auth and returns the daemon radio state', async () => {
    const state = { tx: false, frequency_hz: 7100000, mode: 'USB', power: 50 };
    api.getRadioState.mockResolvedValue({ data: state, status: 200 });
    const request = new NextRequest('http://localhost/api/radio/state', {
      headers: { cookie: 'hermes_session=t', authorization: 'Bearer t' },
    });

    const response = await GET(request);

    expect(api.getRadioState).toHaveBeenCalledWith('hermes_session=t', 'Bearer t');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(state);
  });

  it('returns the daemon error unchanged', async () => {
    api.getRadioState.mockResolvedValue({
      data: { code: 'unavailable', title: 'Unavailable' },
      status: 503,
    });
    const request = new NextRequest('http://localhost/api/radio/state');

    const response = await GET(request);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'unavailable', title: 'Unavailable' });
  });
});
