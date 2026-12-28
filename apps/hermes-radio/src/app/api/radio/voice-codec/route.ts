import { NextRequest, NextResponse } from 'next/server';
import { hermesGet } from '@hermes/api';

// Only the station's configured codec is needed by the profile selector.
export async function GET(request: NextRequest) {
  const { data, status } = await hermesGet('/api/v2/radio/digi',
    request.headers.get('cookie') ?? undefined,
    request.headers.get('authorization') ?? undefined);
  const codec = (data as { voice_codec?: string } | null)?.voice_codec;
  return NextResponse.json({ codec: codec === 'DSTAR' || codec === 'RADEV2' ? codec : null }, { status });
}
