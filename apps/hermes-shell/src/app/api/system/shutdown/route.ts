import { NextRequest, NextResponse } from 'next/server';
import { hermesPost } from '@hermes/api';

/**
 * POST /api/system/shutdown
 *
 * Shuts the station down via hermes-radio-daemon
 * `POST /api/v2/system/shutdown` (admins only). Returns the daemon's status
 * unchanged — 202 when the shutdown is accepted — or its problem+json error.
 * The daemon stays the authority; this route makes no role decisions.
 *
 * @example
 * POST /api/system/shutdown
 * → 202 (no body)
 */
export async function POST(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') ?? undefined;
    const authorization = request.headers.get('authorization') ?? undefined;
    const { data, status } = await hermesPost(
      '/api/v2/system/shutdown',
      {},
      cookie,
      authorization,
    );
    if (data == null) return new NextResponse(null, { status });
    return NextResponse.json(data, { status });
  } catch (error) {
    console.error('[POST /api/system/shutdown]', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 },
    );
  }
}
