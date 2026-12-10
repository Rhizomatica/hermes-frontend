import { NextRequest, NextResponse } from 'next/server';
import { listProfiles } from '@hermes/api';

/**
 * GET /api/radio/profiles
 *
 * Proxies the saved radio profiles (`GET /api/v2/radio/profiles`). The `data`
 * envelope is returned untouched so the client can reuse the daemon shape.
 */
export async function GET(request: NextRequest) {
  const cookie = request.headers.get('cookie') ?? undefined;
  const authorization = request.headers.get('authorization') ?? undefined;
  const { data, status } = await listProfiles(cookie, authorization);
  return NextResponse.json(data, { status });
}
