import { NextRequest, NextResponse } from 'next/server';
import { getRadioSettings } from '@hermes/api';

/**
 * GET /api/radio/settings
 *
 * Proxies the station-wide radio settings (`GET /api/v2/radio/settings`).
 */
export async function GET(request: NextRequest) {
  const cookie = request.headers.get('cookie') ?? undefined;
  const authorization = request.headers.get('authorization') ?? undefined;
  const { data, status } = await getRadioSettings(cookie, authorization);
  return NextResponse.json(data, { status });
}
