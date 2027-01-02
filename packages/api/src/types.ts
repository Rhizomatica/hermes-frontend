/**
 * Shared TypeScript interfaces for the HERMES frontend.
 *
 * These types represent the canonical shapes of data flowing between the
 * frontend and the hermes-radio-daemon station API (`/api/v2` REST and the
 * `hermes.v1` WebSocket), as specified in `api/spec/api-rest.yaml` and
 * `api/spec/api-ws.yaml`.
 *
 * All types are re-exported from packages/api/src/index.ts.
 */

/** GPS fix quality, as reported by hermes-radio-daemon (`Gps.fix`). */
export type GpsFixQuality = 'none' | '2d' | '3d';

/**
 * GPS logging settings (hermes-radio-daemon `GpsSettings`).
 * All fields are optional because updates are partial (`PATCH /api/v2/gps/settings`).
 */
export interface GpsSettings {
  logging?: boolean;
  sample_interval_s?: number;
  file_period_s?: number;
  email?: string | null;
}

/**
 * A recorded GPS position file (hermes-radio-daemon `GpsFile`), as listed by
 * `GET /api/v2/gps/files`. Files are produced every `file_period_s` while
 * logging is enabled and are emailed to `GpsSettings.email` once finished.
 */
export interface GpsFile {
  /** File name (e.g. `positions-20260812.gpx`). */
  name: string;
  /** Size in bytes. */
  size_bytes: number;
  /** When the file was finished (ISO 8601 UTC). */
  created_at: string;
}

/**
 * The station's position-beacon state, returned by `GET /api/v2/gps/beacon`
 * and by `POST /api/v2/gps/sos` / `DELETE /api/v2/gps/sos` (hermes-radio-daemon
 * `Beacon` schema in api-rest.yaml).
 *
 * `emergency` is `0` when no SOS is active, or the distress code set by SOS
 * (1 distress, 2 medical, 3 fire, … per docs/BEACON-FORMAT.md §7).
 */
export interface Beacon {
  enabled: boolean;
  interval_s: number;
  callsign: string;
  station_latitude: number | null;
  station_longitude: number | null;
  emergency_interval_s: number;
  emergency: number;
  running: boolean;
}

/**
 * The station's current position, fix and logging settings, as returned by
 * `GET /api/v2/gps` and carried by the `gps` WebSocket topic (`change: self`).
 */
export interface Gps {
  fix: GpsFixQuality;
  latitude: number | null;
  longitude: number | null;
  altitude_m: number | null;
  at: string | null;
  settings: GpsSettings;
}

/**
 * A single recorded position (breadcrumb point), as listed by
 * `GET /api/v2/gps/trip` (`GpsPoint` in api-rest.yaml).
 */
export interface GpsPoint {
  at: string;
  latitude: number;
  longitude: number;
  altitude_m?: number | null;
  accuracy_m?: number | null;
}

/**
 * A recorded trip (hermes-radio-daemon `Trip`).
 */
export interface Trip {
  id: number;
  started_at: string;
  /** Null while the trip is open. */
  ended_at?: string | null;
  point_count?: number;
}

/**
 * A trip together with its recorded positions (breadcrumb), as returned by
 * `GET /api/v2/gps/trip` (current trip) and `GET /api/v2/gps/trips/{trip_id}`.
 */
export interface TripPoints {
  trip: Trip;
  /** Breadcrumb points, oldest first. */
  data: GpsPoint[];
  next_cursor?: string | null;
}

/**
 * The list response of `GET /api/v2/gps/trips` (recorded trips, newest first).
 */
export interface TripsResponse {
  data: Trip[];
  next_cursor?: string | null;
}

/**
 * Another station's last-known position, as listed by `GET /api/v2/gps/stations`
 * and carried by the `gps` WebSocket topic (`change: peers`).
 */
export interface GpsStationPosition {
  uucp_name: string;
  alias?: string | null;
  display_name?: string | null;
  latitude: number | null;
  longitude: number | null;
  altitude_m?: number | null;
  position_at?: string | null;
}

/**
 * A station this one can reach, with its last-known position, as listed by
 * `GET /api/v2/gps/stations` (hermes-radio-daemon `Station`). Stations with no
 * known position are still listed, with null position fields.
 */
export interface GpsStation {
  /** UUCP system name (the station's callsign). */
  uucp_name: string;
  /** Whether the station is enabled in the UUCP configuration. */
  enabled: boolean;
  /** Last-known latitude, or null when unknown. */
  latitude: number | null;
  /** Last-known longitude, or null when unknown. */
  longitude: number | null;
  /** Last-known altitude in metres, or null. */
  altitude_m?: number | null;
  /** When the last-known position was reported. */
  position_at?: string | null;
  /** Where the last-known position came from, or null when unknown. */
  position_source?: 'gps' | 'manual' | 'estimated' | null;
}

/** The list response of `GET /api/v2/gps/stations`. */
export interface GpsStationsResponse {
  data: GpsStation[];
}

/**
 * Data payload of the `gps` WebSocket topic. The snapshot is the station's own
 * position (`change: self`); `change: peers` carries other stations' positions.
 */
export interface GpsEvent {
  change: 'self' | 'peers';
  gps?: Gps;
  stations?: GpsStationPosition[];
}

/**
 * Radio/transceiver status derived from the hermes-radio-daemon `radio.state`
 * WebSocket topic (`RadioState` in api-rest.yaml). Only the fields the GPS
 * panel surfaces are carried; all are nullable for resilience while the
 * subscription is connecting or a field is absent.
 */
export interface RadioStatus {
  /** Whether the station is transmitting (`tx`). */
  tx: boolean | null;
  /** Current operating frequency in Hz (e.g. 7100000 for 7.100 MHz). */
  frequency: number | null;
  /** Operating mode (e.g. USB, LSB, FM). */
  mode: string | null;
  /** TX power as a percentage (0-100). */
  power: number | null;
}

/**
 * A single Hermes message.
 *
 * `inbox` is true for messages received by the local station and false for
 * messages the local station sent. `dest` may be a single string or an array
 * of recipient addresses (the canonical form is always an array — use
 * `destArray()` from @hermes/api to normalize).
 */
export interface Message {
  id: number;
  inbox: boolean;
  draft: boolean;
  orig: string;
  dest: string[] | string;
  name: string;
  text: string | null;
  file: string | null;
  fileid: string | null;
  mimetype: string | null;
  secure: boolean;
  sent_at: string;
  synced: boolean;
  unread: boolean;
}

/**
 * A grouped conversation with a remote station.
 *
 * `station` is the canonical alias key (see `canonicalize()`), `lastMessage`
 * is the most recent message in the conversation, and `unreadCount` is the
 * number of unread inbound messages (server-provided when available,
 * otherwise derived via `buildConversations()`).
 */
export interface Conversation {
  station: string;
  lastMessage: Message;
  unreadCount: number;
}

/** A known radio station. */
export interface Station {
  name: string;
  alias: string | null;
  status: string;
}

/**
 * The authenticated Hermes user.
 *
 * Matches the station API's `User` schema (hermes-radio-daemon
 * `api-rest.yaml`): `GET /api/v2/session` returns a `Session` whose `user`
 * field is this shape (a `passwordHash` is never present).
 */
export interface HermesUser {
  id: number;
  username: string;
  display_name: string | null;
  avatar: string | null;
  role: HermesRole;
  locale: string | null; // 'en' | 'es' | 'pt-BR' | 'fr'
  phone: string | null;
  location: string | null;
  disabled: boolean;
  lxmf_address: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Station API roles, least to most privileged (api-rest.yaml `Role`). */
export type HermesRole = 'readonly' | 'user' | 'operator' | 'admin';

/** A page of users, as returned by `GET /api/v2/users`. */
export interface UserPage {
  data: HermesUser[];
  next_cursor?: string;
}

/** Body of `POST /api/v2/users` (api-rest.yaml `UserCreate`). */
export interface UserCreate {
  username: string;
  password: string;
  display_name?: string | null;
  role?: HermesRole;
  locale?: string;
  phone?: string;
  location?: string;
}

/**
 * Body of `PATCH /api/v2/users/{id}` (api-rest.yaml `UserPatch`).
 *
 * `role`, `locale` and `disabled` are admin-only; `root` must stay an admin.
 * `phone` and `location` accept `null` to clear the value. `display_name`
 * is a plain string here; only `UserCreate` allows null.
 */
export interface UserPatch {
  display_name?: string;
  role?: HermesRole;
  locale?: string;
  phone?: string | null;
  location?: string | null;
  disabled?: boolean;
}

/**
 * Body of `PUT /api/v2/users/{id}/password` (api-rest.yaml `PasswordChange`).
 *
 * A non-admin changing their own password must send `current_password`. An
 * admin resetting someone else's password may omit it.
 */
export interface PasswordChange {
  current_password?: string;
  new_password: string;
}

/**
 * RFC 9457 problem returned by the station API on errors.
 *
 * Validation failures (422) carry per-field messages under `errors`.
 */
export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  request_id?: string;
  errors?: Record<string, string[]>;
}

// ---------------------------------------------------------------------------
// Radio (Phase 4)
// ---------------------------------------------------------------------------

/** Operating modes from `Mode` in api-rest.yaml. */
export type Mode = 'LSB' | 'USB' | 'CW' | 'FM' | 'AM' | 'DRM' | 'FT8' | 'JS8' | 'RTTY' | 'DSTAR';

/** One atomic radio.state poll. A valid forward reading need not have an SWR. */
export interface TxMeter {
  tx: boolean;
  tx_valid: boolean;
  tx_epoch: number;
  seq: number;
  age_ms: number | null;
  fresh: boolean;
  valid: boolean;
  fwd_valid: boolean;
  swr_valid: boolean;
  fwd_unit: 'W';
  swr_unit: 'ratio';
  fwd_w: number | null;
  swr: number | null;
  bridge?: {
    fwd_raw: number;
    ref_raw: number;
    compensation: number;
    fwd_mw: number | null;
    ref_mw: number | null;
  };
}

/**
 * Live radio state (`radio.state` topic and `GET /api/v2/radio`).
 *
 * Optional fields are only present in partial topic events; a snapshot carries
 * them all. Keep this shape as the daemon sends it — do not derive a separate
 * TX flag or duplicate a field in app state.
 */
export interface RadioState {
  active_profile: number;
  tx: boolean;
  frequency_hz: number;
  mode: Mode;
  power?: number;
  tx_meter?: TxMeter;
  swr?: number | null;
  fwd_w?: number | null;
  ref_w?: number | null;
  s_meter_db?: number | null;
  protection?: boolean;
  /** Advisory flags persist through RX and clear on the next key-up. */
  power_alert?: boolean;
  meter_alert?: boolean;
  digital_voice?: boolean;
  noise_reduction?: boolean;
  backend: 'sbitx' | 'hamlib' | 'none';
  rig_model?: string | null;
  clock_offset_s?: number | null;
  tx_peak?: number | null;
  tx_clipped?: number | null;
  tx_calibration?: unknown;
}

/** A saved radio profile (`RadioProfile`). */
export interface RadioProfile {
  profile: number;
  frequency_hz: number;
  mode: Mode;
  power?: number;
  volume?: number;
  filter_width_hz?: number | null;
  digital_voice?: boolean;
  noise_reduction?: boolean;
}

/** Station-wide radio settings (`RadioSettings`). */
export interface RadioSettings {
  default_profile: number;
  default_profile_fallback_s: number | null;
  step_hz: number;
  swr_limit: number;
  bfo_hz: number | null;
  tx_timeout_s?: number | null;
}

/** Arguments of the `radio.set` command. */
export interface RadioSetArgs {
  profile?: number;
  frequency_hz?: number;
  mode?: Mode;
  power?: number;
  volume?: number;
  filter_width_hz?: number;
  digital_voice?: boolean;
  noise_reduction?: boolean;
}

/** Arguments of the `radio.ptt` command. */
export interface PttArgs {
  on: boolean;
}

/** Arguments of the `radio.select_profile` command. */
export interface SelectProfileArgs {
  profile: number;
}

/**
 * Arguments of the `rtc.offer` command (daemon `API-WS-REFERENCE.md`).
 *
 * `rx` receives the station's audio (default true); `tx` adds the client's
 * microphone and requires the operator role. `sdp` is the client's offer with
 * its ICE candidates already gathered (max 16384 chars).
 */
export interface RtcOfferArgs {
  sdp: string;
  rx?: boolean;
  tx?: boolean;
}

/**
 * Reply data of a successful `rtc.offer`: the station's SDP answer with its
 * host candidates. The client applies it with
 * `setRemoteDescription({ type: 'answer', sdp })`.
 */
export interface RtcAnswer {
  sdp: string;
}

/**
 * A rig control's kind, from radiod's control vocabulary
 * (`radio/radio_controls.h`, the same on every backend): a `level` is a
 * continuous or stepped value (AF, RF, RFPOWER, ...), a `func` is an on/off
 * switch (NB, COMP, VOX, ...) and a `parm` is a rig-wide parameter (ANN,
 * BACKLIGHT, TIME, ...).
 */
export type RigControlKind = 'level' | 'func' | 'parm';

/**
 * The control values a client is watching: `radio.rig` event data and the
 * reply of `rig.get` / `rig.set`. Each control appears under the bucket of
 * its kind — functions carry booleans, levels and parameters numbers.
 */
export interface RigValues {
  /** Failed watch reads. Drop cached values until a fresh reading arrives. */
  unavailable?: string[];
  levels?: Record<string, number>;
  funcs?: Record<string, boolean>;
  parms?: Record<string, number>;
}

/** Arguments of `rig.get`: read one or more controls now (one CAT read each). */
export interface RigGetArgs {
  names: string[];
}

/** Arguments of `rig.set`: set one level, function or parameter. */
export interface RigSetArgs {
  name: string;
  /** A function takes `true`/`false`; a level or parameter a number. */
  value: number | boolean;
}

/** Arguments of `rig.watch`: stream these controls via `radio.rig`. */
export interface RigWatchArgs {
  names: string[];
  /** Read interval in ms; min 250, default 1000. */
  interval_ms?: number;
}

/** A rig control's value type as reported by `rig.controls`. */
export type RigControlType = 'float' | 'int' | 'bool';

/**
 * One entry of the `rig.controls` reply: a control's capabilities only
 * (kind, value type, readability/settability and range). The rig is not
 * read; live values arrive separately via `rig.get` and `radio.rig`.
 */
export interface RigControlInfo {
  name: string;
  kind: RigControlKind;
  type: RigControlType;
  /** `rig.get` and `rig.watch` can read it. */
  get: boolean;
  /** `rig.set` can set it. */
  set: boolean;
  /** Range the rig gives; null when it gives none, and for a func. */
  min: number | null;
  max: number | null;
  /** Step within the range; 0 means any value in it. */
  step: number | null;
  /** Valid discrete values. When present the control is a fixed-choice
   * selector rather than a free-range slider/stepper. */
  choices?: number[] | null;
}

/** Reply data of `rig.controls`: every control the rig has, by name. */
export interface RigControls {
  controls: RigControlInfo[];
}

// ---------------------------------------------------------------------------
// ALE (Automatic Link Establishment)
// ---------------------------------------------------------------------------

/**
 * Which ALE generation is in play: 2G (PC-ALE, MIL-STD-188-141B Appendix A)
 * or 4G (WALE, MIL-STD-188-141D Appendix G).
 */
export type AleGeneration = '2g' | '4g';

/** A 4G (WALE) call/sounding waveform. Only valid for 4G; a 2G call sends 422. */
export type AleWaveform = 'deep' | 'fast';

/** ALE's operating mode (`AleState.mode`). */
export type AleMode = 'monitor' | 'listen' | 'scan';

/**
 * ALE's link-layer state (`AleState.state`).
 *
 * The 2G (PC-ALE) states are `OFF`, `IDLE`, `SCANNING`, `CALLING`,
 * `HANDSHAKE`, `LINKED`, `SOUNDING` and `ERROR`. While a 4G (WALE) call, link
 * or sounding holds the channel (`generation` `4g`), the WALE states
 * `CAPTURED`, `LBT`, `WAITING`, `RINGING`, `CONFIRMING`, `ANSWERING` and
 * `TERMINATING` appear, plus the shared `IDLE`, `CALLING`, `LINKED` and
 * `SOUNDING`. `OFF` is reported in monitor mode.
 */
export type AleStateValue =
  | 'OFF'
  | 'IDLE'
  | 'SCANNING'
  | 'CALLING'
  | 'HANDSHAKE'
  | 'LINKED'
  | 'SOUNDING'
  | 'ERROR'
  | 'CAPTURED'
  | 'LBT'
  | 'WAITING'
  | 'RINGING'
  | 'CONFIRMING'
  | 'ANSWERING'
  | 'TERMINATING';

/** What an ALE event records (`AleEvent.kind`). */
export type AleEventKind =
  | 'word'
  | 'state'
  | 'call'
  | 'linked'
  | 'terminated'
  | 'amd'
  | 'channel'
  | 'sounding'
  | 'wale_pdu';

/**
 * ALE's live state, as returned by `GET /api/v2/ale` and carried by the
 * `ale.state` WebSocket topic (daemon `AleState` in api-rest.yaml).
 *
 * `running`, `mode` and `state` are always present; without ALE (not built, or
 * `ale:enable_ale` off) the daemon reports `running: false`, `mode: monitor`
 * and `state: OFF`. The daemon always sends every field, with `peer` and
 * `channel_heard_at` as `null` when empty.
 */
export interface AleState {
  /** Stable identity on daemons with station calls. Older builds omit this. */
  call?: { id: string; peer: string; phase: string; service: string } | null;
  /** ALE is built in and `ale:enable_ale` is on. */
  running: boolean;
  mode: AleMode;
  /** The link layer's state; `OFF` in monitor mode. */
  state: AleStateValue;
  /**
   * True while an incoming call waits for `accept`/`reject`. Carried for both
   * generations: a 2G call shows `state: HANDSHAKE` (the 4G-only `RINGING`
   * never appears), so use this rather than `state` to detect a waiting call.
   */
  call_waiting?: boolean;
  /** This station's ALE address (≤15 chars). */
  self?: string;
  /** The address called, calling or linked (≤15 chars). */
  peer?: string | null;
  frequency_hz?: number;
  sideband?: 'USB' | 'LSB';
  transmitting?: boolean;
  link_seconds?: number;
  /** The last word heard: unanimous votes of the 2/3 majority voter (0–48). */
  votes?: number;
  /** The number of channels in the channel list. */
  channels?: number;
  /** Who may tune and key: anyone, ALE alone, or anyone on ALE's channel. */
  owner?: 'none' | 'ale' | 'ale_channel';
  /** What the link was handed to: nothing (or no link), voice, or Mercury. */
  handoff?: 'none' | 'voice' | 'data';
  auto_respond?: boolean;
  /** When others were last heard using the channel. */
  channel_heard_at?: string | null;
  /** RX audio the receivers fell behind on. */
  samples_dropped?: number;
  /** Whose state this is: 2G, or 4G while a 4G call/link/sounding holds the channel. */
  generation?: AleGeneration;
  /** `ale:generation`: the calls/soundings this station places when they do not say. */
  calls_generation?: AleGeneration;
}

/**
 * A single ALE event, as returned by `GET /api/v2/ale/events` and carried by
 * the `ale.events` WebSocket topic (daemon `AleEvent` in api-rest.yaml).
 *
 * Addresses and AMD text came over the air and are untrusted: render as plain
 * text. A 4G AMD shows `~` for each character lost to a PDU that failed its
 * check.
 */
export interface AleEvent {
  id: number;
  /** ISO 8601 UTC timestamp. */
  at: string;
  kind: AleEventKind;
  /** An address; a word's 3 characters. */
  peer?: string | null;
  /** AMD text, the new state, why a link ended, or a sounding's TIS/TWAS. */
  text?: string | null;
  frequency_hz?: number | null;
  /** A word's receiver. */
  receiver?: 'stock' | 'combining' | null;
  /** Words the combining receiver summed. */
  combined?: number | null;
  preamble?: 'DATA' | 'THRU' | 'TO' | 'TWAS' | 'FROM' | 'TIS' | 'CMD' | 'REP' | null;
  /** A word's or a sounding's unanimous votes (0–48). */
  unanimous?: number | null;
  generation?: AleGeneration;
}

/** Body of `POST /api/v2/ale/start` (daemon `AleStartArgs`). */
export interface AleStartArgs {
  mode: 'listen' | 'scan';
}

/**
 * Body of `POST /api/v2/ale/call` (daemon `AleCallArgs`).
 *
 * `to` is required and must match the ALE address pattern
 * (`^[A-Z0-9@?]+$`, ≤15 chars). `amd` uses the expanded set (`0x20–0x5F`,
 * uppercase, ≤90; a space is a valid character and is kept) — validate with
 * `normalizeAmd` from `@hermes/api`. `waveform` is 4G-only; a 2G call with it
 * sends 422.
 */
export interface AleCallArgs {
  to: string;
  amd?: string;
  handoff?: 'data' | 'voice';
  voice_mode?: 'ssb' | 'rade';
  generation?: AleGeneration;
  waveform?: AleWaveform;
}

/**
 * Body of `POST /api/v2/ale/sound` (daemon `AleSoundArgs`).
 *
 * `waveform` is 4G-only; a 2G sounding with it sends 422.
 */
export interface AleSoundArgs {
  /** A TWAS sounding: here, but not taking calls. Default false. */
  twas?: boolean;
  generation?: AleGeneration;
  waveform?: AleWaveform;
}

/** Pagination query for `GET /api/v2/ale/events`. */
export interface AleEventsQuery {
  /** Page size; daemon default 50, max 200. */
  limit?: number;
  /** The `next_cursor` of the previous page. */
  cursor?: string;
}
