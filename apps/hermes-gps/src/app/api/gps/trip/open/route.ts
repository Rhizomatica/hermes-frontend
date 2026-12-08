import { NextRequest, NextResponse } from 'next/server';
import { hermesPost } from '@hermes/api';
import { mockOpenTrip } from '@/lib/mockGps';

/**
 * POST /api/gps/trip/open
 *
 * Opens a named trip over the station's track via hermes-radio-daemon
 * `POST /api/v2/gps/trip/open` (operator role). A trip is a named time range
 * of the track, starting now; there is at most one open trip.
 *
 * @example
 * POST /api/gps/trip/open { name: "Field day" }
 * → 200 { id, name, started_at, ended_at, point_count }
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { name?: unknown };
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 64) {
      return NextResponse.json(
        { code: 'invalid_name', message: 'A trip name of 1 to 64 characters is required' },
        { status: 422 },
      );
    }

    if (process.env.NEXT_PUBLIC_MOCK_GPS === 'true') {
      const opened = mockOpenTrip(name);
      if (!opened) {
        return NextResponse.json(
          { code: 'trip_open', message: 'A trip is already open' },
          { status: 409 },
        );
      }
      return NextResponse.json(opened, { status: 200 });
    }

    const cookie = request.headers.get('cookie') ?? undefined;
    const authorization = request.headers.get('authorization') ?? undefined;

    const { data, status } = await hermesPost(
      '/api/v2/gps/trip/open',
      { name },
      cookie,
      authorization,
    );

    return NextResponse.json(data, { status });
  } catch (error) {
    console.error('[POST /api/gps/trip/open]', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 },
    );
  }
}
