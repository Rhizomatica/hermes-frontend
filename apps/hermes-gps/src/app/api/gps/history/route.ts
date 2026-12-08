import { NextRequest, NextResponse } from 'next/server';
import { hermesGet, type GpsPoint } from '@hermes/api';
import { mockHistory } from '@/lib/mockGps';

/**
 * GET /api/gps/history
 *
 * Proxies the station's breadcrumb trail from hermes-radio-daemon
 * `GET /api/v2/gps/track` (the station's positions over a time range,
 * oldest-first). Trips are time ranges over this track rather than separate
 * recordings, so no open trip is needed for the trail to exist.
 *
 * `since`/`until` are forwarded when the client supplies them; otherwise the
 * daemon's default range (the last day) is used. The trail is capped at 500
 * points, the same limit the client keeps.
 *
 * @example
 * GET /api/gps/history?since=2026-08-11T00:00:00Z
 * → 200 { data: [{ at, latitude, longitude, altitude_m }, ...] }
 */
export async function GET(request: NextRequest) {
  try {
    if (process.env.NEXT_PUBLIC_MOCK_GPS === 'true') {
      return NextResponse.json({ data: mockHistory() }, { status: 200 });
    }

    const params = new URLSearchParams();
    const since = request.nextUrl.searchParams.get('since');
    const until = request.nextUrl.searchParams.get('until');
    if (since) params.set('since', since);
    if (until) params.set('until', until);
    params.set('limit', '500');

    const cookie = request.headers.get('cookie') ?? undefined;
    const { data, status } = await hermesGet(
      `/api/v2/gps/track?${params.toString()}`,
      cookie,
    );

    if (status >= 400) {
      return NextResponse.json(data, { status });
    }

    const track = (data ?? {}) as { data?: GpsPoint[] };
    const points = Array.isArray(track.data) ? track.data.slice(0, 500) : [];

    return NextResponse.json({ data: points }, { status });
  } catch (error) {
    console.error('[GET /api/gps/history]', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 },
    );
  }
}
