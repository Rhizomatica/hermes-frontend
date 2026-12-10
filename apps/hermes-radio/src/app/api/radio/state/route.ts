import { NextRequest, NextResponse } from 'next/server';
import { getRadioState } from '@hermes/api';

/**
 * GET /api/radio/state
 *
 * Proxies the daemon's live radio state (`GET /api/v2/radio`) with the session
 * cookie. The daemon stays the authority; this route makes no role decisions.
 */
export async function GET(request: NextRequest) {
  const cookie = request.headers.get('cookie') ?? undefined;
  const authorization = request.headers.get('authorization') ?? undefined;
  const { data, status } = await getRadioState(cookie, authorization);
  return NextResponse.json(data, { status });
}
