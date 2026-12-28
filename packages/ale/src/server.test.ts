import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from './server';

const api = vi.hoisted(() => ({
  getAleState: vi.fn(),
  getAleEvents: vi.fn(),
  startAle: vi.fn(),
  stopAle: vi.fn(),
  callAle: vi.fn(),
  acceptAle: vi.fn(),
  rejectAle: vi.fn(),
  terminateAle: vi.fn(),
  soundAle: vi.fn(),
}));

vi.mock('@hermes/api', () => api);

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
});

/** params for an optional catch-all `[[...slug]]` route. */
const params = (slug?: string[]) => ({ params: Promise.resolve({ slug }) });

const ok = (data: unknown) => ({ data, status: 200 });

describe('GET /api/ale', () => {
  it('forwards getAleState for the root path', async () => {
    api.getAleState.mockResolvedValue(ok({ running: true }));
    const response = await GET(
      new NextRequest('http://localhost/api/ale', {
        headers: { cookie: 'hermes_session=t' },
      }),
      params(undefined),
    );

    expect(api.getAleState).toHaveBeenCalledWith('hermes_session=t', undefined);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ running: true });
  });

  it('passes an authorization header through', async () => {
    api.getAleState.mockResolvedValue(ok({}));
    const response = await GET(
      new NextRequest('http://localhost/api/ale', {
        headers: { authorization: 'Bearer abc' },
      }),
      params(undefined),
    );

    expect(api.getAleState).toHaveBeenCalledWith(undefined, 'Bearer abc');
    expect(response.status).toBe(200);
  });

  it('forwards the events query', async () => {
    api.getAleEvents.mockResolvedValue(ok({ data: [] }));
    const response = await GET(
      new NextRequest('http://localhost/api/ale/events?limit=20&cursor=abc'),
      params(['events']),
    );

    expect(api.getAleEvents).toHaveBeenCalledWith(
      { limit: 20, cursor: 'abc' },
      undefined,
      undefined,
    );
    expect(response.status).toBe(200);
  });

  it('forwards events with no query', async () => {
    api.getAleEvents.mockResolvedValue(ok({ data: [] }));
    const response = await GET(
      new NextRequest('http://localhost/api/ale/events'),
      params(['events']),
    );
    expect(api.getAleEvents).toHaveBeenCalledWith({}, undefined, undefined);
    expect(response.status).toBe(200);
  });

  it('returns 404 for an unknown GET sub-path', async () => {
    const response = await GET(
      new NextRequest('http://localhost/api/ale/unknown'),
      params(['unknown']),
    );
    expect(response.status).toBe(404);
    expect(api.getAleState).not.toHaveBeenCalled();
    expect(api.getAleEvents).not.toHaveBeenCalled();
  });

  it('returns 500 when the daemon helper throws', async () => {
    api.getAleState.mockRejectedValue(new Error('boom'));
    const response = await GET(
      new NextRequest('http://localhost/api/ale'),
      params(undefined),
    );
    expect(response.status).toBe(500);
  });
});

describe('POST /api/ale', () => {
  it('forwards startAle with a body', async () => {
    api.startAle.mockResolvedValue(ok({ mode: 'listen' }));
    const response = await POST(
      new NextRequest('http://localhost/api/ale/start', {
        method: 'POST',
        body: JSON.stringify({ mode: 'listen' }),
        headers: { 'Content-Type': 'application/json' },
      }),
      params(['start']),
    );

    expect(api.startAle).toHaveBeenCalledWith({ mode: 'listen' }, undefined, undefined);
    expect(response.status).toBe(200);
  });

  it('rejects invalid JSON on startAle', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/ale/start', {
        method: 'POST',
        body: '{',
        headers: { 'Content-Type': 'application/json' },
      }),
      params(['start']),
    );
    expect(response.status).toBe(400);
    expect(api.startAle).not.toHaveBeenCalled();
  });

  it('rejects a missing body on startAle', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/ale/start', { method: 'POST' }),
      params(['start']),
    );
    expect(response.status).toBe(400);
    expect(api.startAle).not.toHaveBeenCalled();
  });

  it('forwards callAle with a body', async () => {
    api.callAle.mockResolvedValue(ok({}));
    const response = await POST(
      new NextRequest('http://localhost/api/ale/call', {
        method: 'POST',
        body: JSON.stringify({ to: 'PU2UIT3' }),
        headers: { 'Content-Type': 'application/json' },
      }),
      params(['call']),
    );
    expect(api.callAle).toHaveBeenCalledWith({ to: 'PU2UIT3' }, undefined, undefined);
    expect(response.status).toBe(200);
  });

  it('rejects invalid JSON on callAle', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/ale/call', {
        method: 'POST',
        body: '{',
        headers: { 'Content-Type': 'application/json' },
      }),
      params(['call']),
    );
    expect(response.status).toBe(400);
    expect(api.callAle).not.toHaveBeenCalled();
  });

  it.each([
    ['stop', 'stopAle'],
    ['accept', 'acceptAle'],
    ['reject', 'rejectAle'],
    ['terminate', 'terminateAle'],
  ] as const)('forwards %s without a body', async (operation, helper) => {
    api[helper].mockResolvedValue(ok({}));
    const response = await POST(
      new NextRequest(`http://localhost/api/ale/${operation}`, { method: 'POST' }),
      params([operation]),
    );
    expect(api[helper]).toHaveBeenCalledWith(undefined, undefined);
    expect(response.status).toBe(200);
  });

  it('forwards soundAle with a body', async () => {
    api.soundAle.mockResolvedValue(ok({}));
    const response = await POST(
      new NextRequest('http://localhost/api/ale/sound', {
        method: 'POST',
        body: JSON.stringify({ twas: true }),
        headers: { 'Content-Type': 'application/json' },
      }),
      params(['sound']),
    );
    expect(api.soundAle).toHaveBeenCalledWith({ twas: true }, undefined, undefined);
    expect(response.status).toBe(200);
  });

  it('forwards soundAle with an empty body', async () => {
    api.soundAle.mockResolvedValue(ok({}));
    const response = await POST(
      new NextRequest('http://localhost/api/ale/sound', { method: 'POST' }),
      params(['sound']),
    );
    expect(api.soundAle).toHaveBeenCalledWith({}, undefined, undefined);
    expect(response.status).toBe(200);
  });

  it('rejects invalid JSON on soundAle', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/ale/sound', {
        method: 'POST',
        body: '{',
        headers: { 'Content-Type': 'application/json' },
      }),
      params(['sound']),
    );
    expect(response.status).toBe(400);
    expect(api.soundAle).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown POST operation', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/ale/unknown', { method: 'POST' }),
      params(['unknown']),
    );
    expect(response.status).toBe(404);
  });

  it('returns 500 when the daemon helper throws', async () => {
    api.stopAle.mockRejectedValue(new Error('boom'));
    const response = await POST(
      new NextRequest('http://localhost/api/ale/stop', { method: 'POST' }),
      params(['stop']),
    );
    expect(response.status).toBe(500);
  });

  it('returns 404 for POST to the root (no operation)', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/ale', { method: 'POST' }),
      params(undefined),
    );
    expect(response.status).toBe(404);
  });
});
