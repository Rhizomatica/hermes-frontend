import { NextRequest, NextResponse } from 'next/server';
import { hermesGet } from '@hermes/api';

/**
 * GET /api/gps
 *
 * Proxies the station's position, fix and logging settings from
 * hermes-radio-daemon `GET /api/v2/gps`. Used by the shell dashboard's map
 * card as the initial reading before the `gps` WebSocket topic takes over.
 *
 * @example
 * GET /api/gps
 * → 200 { fix, latitude, longitude, altitude_m, at, settings }
 */
export async function GET(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') ?? undefined;
    const authorization = request.headers.get('authorization') ?? undefined;
    const { data, status } = await hermesGet('/api/v2/gps', cookie, authorization);
    return NextResponse.json(data, { status });
  } catch (error) {
    console.error('[GET /api/gps]', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
