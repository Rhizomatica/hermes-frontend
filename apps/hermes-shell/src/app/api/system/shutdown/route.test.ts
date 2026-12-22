import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';

const api = vi.hoisted(() => ({
  hermesPost: vi.fn(),
}));

vi.mock('@hermes/api', () => api);

beforeEach(() => {
  api.hermesPost.mockReset();
});

describe('POST /api/system/shutdown', () => {
  it('forwards auth and returns 202 with an empty body when accepted', async () => {
    api.hermesPost.mockResolvedValue({ data: null, status: 202 });
    const request = new NextRequest('http://localhost/api/system/shutdown', {
      method: 'POST',
      headers: { cookie: 'hermes_session=t', authorization: 'Bearer t' },
    });

    const response = await POST(request);

    expect(api.hermesPost).toHaveBeenCalledWith(
      '/api/v2/system/shutdown',
      {},
      'hermes_session=t',
      'Bearer t',
    );
    expect(response.status).toBe(202);
  });

  it('returns the daemon error unchanged', async () => {
    api.hermesPost.mockResolvedValue({
      data: { code: 'forbidden', title: 'Forbidden' },
      status: 403,
    });
    const request = new NextRequest('http://localhost/api/system/shutdown', {
      method: 'POST',
    });

    const response = await POST(request);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ code: 'forbidden', title: 'Forbidden' });
  });
});
