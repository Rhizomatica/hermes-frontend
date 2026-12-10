import { NextResponse } from 'next/server';
import { hermesGet } from '@hermes/api';

/**
 * GET /api/radio/health
 *
 * Proxies the station API health probe so the radio app can tell whether the
 * daemon it operates is reachable and built with the Go API. Backend endpoint:
 * GET /api/v2/health.
 */
export async function GET() {
  const { data, status } = await hermesGet('/api/v2/health');
  return NextResponse.json(data, { status });
}
