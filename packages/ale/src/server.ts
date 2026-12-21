import { NextRequest, NextResponse } from 'next/server';
import {
  getAleState,
  getAleEvents,
  startAle,
  stopAle,
  callAle,
  acceptAle,
  rejectAle,
  terminateAle,
  soundAle,
  type AleEventsQuery,
  type AleStartArgs,
  type AleCallArgs,
  type AleSoundArgs,
} from '@hermes/api';

/**
 * Shared ALE proxy route handler.
 *
 * Written once here and mounted per app as a one-line optional catch-all:
 *
 * ```ts
 * // apps/<app>/src/app/api/ale/[[...slug]]/route.ts
 * export { GET, POST } from '@hermes/ale/server';
 * ```
 *
 * It forwards to the daemon's ALE REST surface (`/api/v2/ale/…`), which stays
 * the authority (role checks, 409 `busy`, 422 validation). The browser never
 * calls the daemon REST directly.
 *
 * Routing (mounted at `/api/ale`):
 * - `GET  /api/ale`           → `getAleState`
 * - `GET  /api/ale/events`    → `getAleEvents` (`limit`/`cursor` query)
 * - `POST /api/ale/start`     → `startAle`   (body required)
 * - `POST /api/ale/stop`      → `stopAle`
 * - `POST /api/ale/call`      → `callAle`    (body required)
 * - `POST /api/ale/accept`    → `acceptAle`
 * - `POST /api/ale/reject`    → `rejectAle`
 * - `POST /api/ale/terminate` → `terminateAle`
 * - `POST /api/ale/sound`     → `soundAle`   (body optional)
 */

type Params = Promise<{ slug?: string[] }>;

function auth(request: NextRequest): { cookie?: string; authorization?: string } {
  return {
    cookie: request.headers.get('cookie') ?? undefined,
    authorization: request.headers.get('authorization') ?? undefined,
  };
}

/**
 * Read the JSON body, or `null` when there is none. Returns `undefined` when a
 * body is present but not valid JSON, so callers can tell the two apart.
 */
async function readBody(request: NextRequest): Promise<unknown | null | undefined> {
  const text = await request.text();
  if (text === '') return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function invalidJson(): NextResponse {
  return NextResponse.json({ message: 'Invalid JSON' }, { status: 400 });
}

function notFound(): NextResponse {
  return NextResponse.json({ message: 'Not found' }, { status: 404 });
}

export async function GET(request: NextRequest, { params }: { params: Params }) {
  const { slug } = await params;
  const segments = slug ?? [];
  const { cookie, authorization } = auth(request);

  try {
    if (segments.length === 0) {
      const { data, status } = await getAleState(cookie, authorization);
      return NextResponse.json(data, { status });
    }

    if (segments.length === 1 && segments[0] === 'events') {
      const { searchParams } = request.nextUrl;
      const query: AleEventsQuery = {};
      const limit = searchParams.get('limit');
      const cursor = searchParams.get('cursor');
      if (limit != null) query.limit = Number(limit);
      if (cursor != null) query.cursor = cursor;

      const { data, status } = await getAleEvents(query, cookie, authorization);
      return NextResponse.json(data, { status });
    }

    return notFound();
  } catch (error) {
    console.error('[GET /api/ale]', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Params }) {
  const { slug } = await params;
  const segments = slug ?? [];
  if (segments.length !== 1) return notFound();
  const operation = segments[0];

  try {
    const { cookie, authorization } = auth(request);

    switch (operation) {
      case 'start': {
        const body = await readBody(request);
        if (body == null || body === undefined) return invalidJson();
        const { data, status } = await startAle(body as AleStartArgs, cookie, authorization);
        return NextResponse.json(data, { status });
      }
      case 'stop': {
        const { data, status } = await stopAle(cookie, authorization);
        return NextResponse.json(data, { status });
      }
      case 'call': {
        const body = await readBody(request);
        if (body == null || body === undefined) return invalidJson();
        const { data, status } = await callAle(body as AleCallArgs, cookie, authorization);
        return NextResponse.json(data, { status });
      }
      case 'accept': {
        const { data, status } = await acceptAle(cookie, authorization);
        return NextResponse.json(data, { status });
      }
      case 'reject': {
        const { data, status } = await rejectAle(cookie, authorization);
        return NextResponse.json(data, { status });
      }
      case 'terminate': {
        const { data, status } = await terminateAle(cookie, authorization);
        return NextResponse.json(data, { status });
      }
      case 'sound': {
        const body = await readBody(request);
        if (body === undefined) return invalidJson();
        const { data, status } = await soundAle(
          (body ?? {}) as AleSoundArgs,
          cookie,
          authorization,
        );
        return NextResponse.json(data, { status });
      }
      default:
        return notFound();
    }
  } catch (error) {
    console.error(`[POST /api/ale/${operation}]`, error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
