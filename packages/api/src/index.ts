import http from 'node:http';
import https from 'node:https';
import { buildRequestOptions } from './requestOptions';
import type { AleStartArgs, AleCallArgs, AleSoundArgs, AleEventsQuery } from './types';

function getBase(): string {
  const url = process.env.HERMES_API_URL ?? 'http://localhost:8080';
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

function getSessionTokenFromCookie(cookie?: string): string | null {
  if (!cookie) return null;
  const match = cookie.match(/(?:^|;\s*)hermes_session=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function buildAuthHeaders(cookie?: string, authorization?: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (cookie) {
    headers['Cookie'] = cookie;
    // The station API enforces CSRF on state-changing requests authenticated
    // with the session cookie. This proxy is not a browser, so it opts out
    // with X-Hermes-CSRF: 1 (Bearer-authenticated requests are exempt anyway).
    headers['X-Hermes-CSRF'] = '1';
  }
  // Prefer an explicit Authorization header; otherwise derive it from the
  // hermes_session cookie (the session token is opaque).
  const token = authorization ?? getSessionTokenFromCookie(cookie);
  if (token) headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  return headers;
}

function hermesRequest(
  path: string,
  method: string,
  body?: string,
  cookie?: string,
  authorization?: string,
): Promise<{ data: unknown; status: number }> {
  const base = getBase();
  const url = new URL(path.startsWith('/') ? path : '/' + path, base);
  const isHttps = url.protocol === 'https:';

  return new Promise((resolve) => {
    const headers: Record<string, string | number> = {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(cookie, authorization),
    };
    if (body) headers['Content-Length'] = Buffer.byteLength(body);

    const transport = isHttps ? https : http;

    const req = transport.request(
      buildRequestOptions(url, method, headers),
      (res) => {
        let raw = '';
        res.on('data', (chunk: string) => { raw += chunk; });
        res.on('end', () => {
          const status = res.statusCode ?? 200;
          if (raw.trim() === '') {
            resolve({ data: null, status });
            return;
          }
          try {
            resolve({ data: JSON.parse(raw), status });
          } catch {
            resolve({ data: { message: 'Invalid API response', raw: raw.slice(0, 400) }, status: 502 });
          }
        });
      },
    );

    req.setTimeout(10_000, () => {
      req.destroy(new Error('Hermes API request timed out'));
    });
    req.on('error', () => {
      resolve({ data: { message: 'Could not reach the Hermes API.' }, status: 503 });
    });

    if (body) req.write(body);
    req.end();
  });
}

export type {
  Beacon,
  Gps,
  GpsPoint,
  GpsSettings,
  GpsFile,
  GpsFixQuality,
  GpsStationPosition,
  GpsStation,
  GpsStationsResponse,
  GpsEvent,
  Trip,
  TripPoints,
  TripsResponse,
  RadioStatus,
  RadioState,
  TxMeter,
  RadioProfile,
  RadioSettings,
  RadioSetArgs,
  PttArgs,
  SelectProfileArgs,
  RtcOfferArgs,
  RtcAnswer,
  RigControlKind,
  RigValues,
  RigGetArgs,
  RigSetArgs,
  RigWatchArgs,
  RigControlType,
  RigControlInfo,
  RigControls,
  AleGeneration,
  AleWaveform,
  AleMode,
  AleStateValue,
  AleEventKind,
  AleState,
  AleEvent,
  AleStartArgs,
  AleCallArgs,
  AleSoundArgs,
  AleEventsQuery,
  Mode,
  Message,
  Conversation,
  Station,
  HermesUser,
  HermesRole,
  UserPage,
  UserCreate,
  UserPatch,
  PasswordChange,
  Problem,
} from './types';
export { destArray, stationId, canonicalize } from './normalize';
export { buildConversations, filterConversation } from './conversation';
export { MODES, DIGITAL_MODES, isDigitalMode } from './radio';
export {
  ALE_STATES_2G,
  ALE_STATES_4G,
  ALE_STATES,
  ALE_EVENT_KINDS,
  ALE_ADDRESS_RE,
  ALE_ADDRESS_MAX,
  ALE_AMD_MAX,
  ALE_LOST_CHAR,
  normalizeAmd,
  renderAmd,
} from './ale';
export type { NormalizeAmdResult } from './ale';

export const hermesGet = (path: string, cookie?: string, authorization?: string) =>
  hermesRequest(path, 'GET', undefined, cookie, authorization);

export const hermesPost = (path: string, body: unknown, cookie?: string, authorization?: string) =>
  hermesRequest(path, 'POST', JSON.stringify(body), cookie, authorization);

export const hermesPatch = (path: string, body: unknown, cookie?: string, authorization?: string) =>
  hermesRequest(path, 'PATCH', JSON.stringify(body), cookie, authorization);

export const hermesPut = (path: string, body: unknown, cookie?: string, authorization?: string) =>
  hermesRequest(path, 'PUT', JSON.stringify(body), cookie, authorization);

export const hermesDelete = (path: string, cookie?: string, authorization?: string) =>
  hermesRequest(path, 'DELETE', undefined, cookie, authorization);

/**
 * Radio REST helpers used by the app's same-origin proxy routes.
 * The browser never calls the daemon REST directly.
 */
export const getRadioState = (cookie?: string, authorization?: string) =>
  hermesGet('/api/v2/radio', cookie, authorization);

export const listProfiles = (cookie?: string, authorization?: string) =>
  hermesGet('/api/v2/radio/profiles', cookie, authorization);

export const getRadioSettings = (cookie?: string, authorization?: string) =>
  hermesGet('/api/v2/radio/settings', cookie, authorization);

/**
 * ALE REST helpers used by the apps' same-origin proxy routes.
 * The browser never calls the daemon REST directly.
 */
export const getAleState = (cookie?: string, authorization?: string) =>
  hermesGet('/api/v2/ale', cookie, authorization);

export const getAleEvents = (
  query?: AleEventsQuery,
  cookie?: string,
  authorization?: string,
) => {
  const params = new URLSearchParams();
  if (query?.limit != null) params.set('limit', String(query.limit));
  if (query?.cursor != null) params.set('cursor', query.cursor);
  const qs = params.toString();
  return hermesGet(`/api/v2/ale/events${qs ? `?${qs}` : ''}`, cookie, authorization);
};

export const startAle = (body: AleStartArgs, cookie?: string, authorization?: string) =>
  hermesPost('/api/v2/ale/start', body, cookie, authorization);

export const stopAle = (cookie?: string, authorization?: string) =>
  hermesPost('/api/v2/ale/stop', {}, cookie, authorization);

export const callAle = (body: AleCallArgs, cookie?: string, authorization?: string) =>
  hermesPost('/api/v2/ale/call', body, cookie, authorization);

export const acceptAle = (cookie?: string, authorization?: string) =>
  hermesPost('/api/v2/ale/accept', {}, cookie, authorization);

export const rejectAle = (cookie?: string, authorization?: string) =>
  hermesPost('/api/v2/ale/reject', {}, cookie, authorization);

export const terminateAle = (cookie?: string, authorization?: string) =>
  hermesPost('/api/v2/ale/terminate', {}, cookie, authorization);

export const soundAle = (body: AleSoundArgs, cookie?: string, authorization?: string) =>
  hermesPost('/api/v2/ale/sound', body, cookie, authorization);

interface MultipartFile {
  fieldName: string;
  filename: string;
  mimetype: string;
  buffer: Buffer;
}

export function hermesPostMultipart(
  path: string,
  fields: Array<[string, string]>,
  file: MultipartFile,
  cookie?: string,
): Promise<{ data: unknown; status: number }> {
  const base = getBase();
  const url = new URL(path.startsWith('/') ? path : '/' + path, base);
  const boundary = `----HermesBoundary${Date.now().toString(16)}`;
  const isHttps = url.protocol === 'https:';

  const parts: Buffer[] = [];
  for (const [name, value] of fields) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
    ));
  }
  parts.push(Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.filename}"\r\nContent-Type: ${file.mimetype}\r\n\r\n`,
  ));
  parts.push(file.buffer);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

  const body = Buffer.concat(parts);
  const transport = isHttps ? https : http;

  return new Promise((resolve) => {
    const headers: Record<string, string | number> = {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': body.byteLength,
      ...buildAuthHeaders(cookie),
    };

    const req = transport.request(
      buildRequestOptions(url, 'POST', headers),
      (res) => {
        let raw = '';
        res.on('data', (chunk: string) => { raw += chunk; });
        res.on('end', () => {
          try {
            resolve({ data: JSON.parse(raw), status: res.statusCode ?? 200 });
          } catch {
            resolve({ data: { message: 'Invalid API response', raw: raw.slice(0, 400) }, status: 502 });
          }
        });
      },
    );
    req.setTimeout(10_000, () => {
      req.destroy(new Error('Hermes API request timed out'));
    });
    req.on('error', () => resolve({ data: { message: 'Could not reach the Hermes API.' }, status: 503 }));
    req.write(body);
    req.end();
  });
}

export function hermesGetBuffer(
  path: string,
  cookie?: string,
): Promise<{ buffer: Buffer; status: number; contentType: string }> {
  const base = getBase();
  const url = new URL(path.startsWith('/') ? path : '/' + path, base);
  const isHttps = url.protocol === 'https:';
  const transport = isHttps ? https : http;

  return new Promise((resolve) => {
    const extraHeaders: Record<string, string> = buildAuthHeaders(cookie);
    const req = transport.request(
      buildRequestOptions(url, 'GET', { ...extraHeaders }),
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => { chunks.push(chunk); });
        res.on('end', () => {
          resolve({
            buffer: Buffer.concat(chunks),
            status: res.statusCode ?? 200,
            contentType: res.headers['content-type'] ?? 'application/octet-stream',
          });
        });
      },
    );
    req.setTimeout(10_000, () => {
      req.destroy(new Error('Hermes API request timed out'));
    });
    req.on('error', () => resolve({ buffer: Buffer.alloc(0), status: 503, contentType: 'application/octet-stream' }));
    req.end();
  });
}

export { mockGps, MOCK_GPS_BASE } from './mock-gps';
