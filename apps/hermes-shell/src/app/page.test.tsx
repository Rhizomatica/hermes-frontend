import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { HermesUser } from '@hermes/api';
import AppSelector from './page';

const guardState = vi.hoisted(() => ({
  user: null as HermesUser | null,
}));

const radioState = vi.hoisted(() => ({
  status: null as {
    frequency: number | null;
    mode: string | null;
    tx: boolean | null;
    power: number | null;
  } | null,
}));

const gpsState = vi.hoisted(() => ({
  position: null as {
    fix: 'none' | '2d' | '3d';
    latitude: number | null;
    longitude: number | null;
    altitude_m: number | null;
    at: string | null;
    settings: Record<string, unknown>;
  } | null,
}));

const stationState = vi.hoisted(() => ({
  info: {
    stationName: null as string | null,
    domain: null as string | null,
    version: null as string | null,
    uptime: null as number | string | null,
    callsign: null as string | null,
    loading: false,
  },
}));

const infoListProps = vi.hoisted(() => ({
  calls: [] as Array<{ title?: string; items: { label: string; value: unknown }[] }>,
}));

vi.mock('@hermes/shared-auth', () => ({
  useAuthGuard: () => guardState.user,
  useLocale: () => ({ locale: 'en' }),
  AppNavbar: ({ title, subtitle }: { title?: ReactNode; subtitle?: ReactNode }) => (
    <header>
      <span>{title}</span>
      <span>{subtitle}</span>
    </header>
  ),
  useWebSocket: () => ({ connectionState: 'connected' }),
  useAppUrl: (app: string, _path?: string, fallback = '/') =>
    app === 'gps'
      ? 'http://localhost:4001/'
      : app === 'chat'
        ? 'http://localhost:4002/'
        : app === 'radio'
          ? 'http://localhost:4003/'
          : fallback,
}));

vi.mock('@hermes/ui', () => ({
  LoadingSpinner: ({ label }: { label?: string }) => <div role="status">{label}</div>,
  PageContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  PageShell: ({ children, className }: { children: ReactNode; className?: string }) => (
    <main className={className}>{children}</main>
  ),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('lucide-react', () => ({
  MapPin: () => <span data-testid="icon-map" />,
  MessagesSquare: () => <span data-testid="icon-chat" />,
  RadioTower: () => <span data-testid="icon-radio" />,
  ArrowRight: () => <span data-testid="icon-arrow-right" />,
  Users: () => <span data-testid="icon-users" />,
  UserRound: () => <span data-testid="icon-user" />,
}));

vi.mock('@/hooks/useRadioStatus', () => ({
  useRadioStatus: () => radioState.status,
}));

vi.mock('@/hooks/useStationInfo', () => ({
  useStationInfo: () => stationState.info,
}));

vi.mock('@/hooks/useGpsPosition', () => ({
  useGpsPosition: () => gpsState.position,
}));

vi.mock('@/components/StationStatusCard', () => ({
  default: ({ user }: { user: { name: string; initials: string } }) => (
    <div data-testid="station-status">
      <span>{user.name}</span>
      <span>{user.initials}</span>
    </div>
  ),
  formatUptime: (value: number | null) => {
    if (value == null) return null;
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor((value % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  },
}));

vi.mock('@/components/LocationMapCard', () => ({
  default: (props: { latitude: number; longitude: number; href: string }) => (
    <a data-testid="location-map" href={props.href}>
      {props.latitude},{props.longitude}
    </a>
  ),
}));

vi.mock('@/components/InfoList', () => ({
  default: (props: { title?: string; items: { label: string; value: unknown }[] }) => {
    infoListProps.calls.push(props);
    return <div data-testid="info-list" />;
  },
}));

function makeUser(overrides: Partial<HermesUser> = {}): HermesUser {
  return {
    id: 1,
    username: 'pu2uit',
    display_name: 'Matheus Oliveira',
    avatar: null,
    role: 'operator',
    locale: 'en',
    phone: null,
    location: null,
    disabled: false,
    lxmf_address: null,
    last_login_at: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('AppSelector', () => {
  beforeEach(() => {
    guardState.user = null;
    radioState.status = null;
    gpsState.position = null;
    stationState.info = {
      stationName: null,
      domain: null,
      version: null,
      uptime: null,
      callsign: null,
      loading: false,
    };
    infoListProps.calls = [];
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('shows a loading spinner while the auth guard resolves', () => {
    guardState.user = null;
    render(<AppSelector />);
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('renders the station dashboard, initials, and app cards once authenticated', () => {
    guardState.user = makeUser();
    render(<AppSelector />);

    expect(screen.getByTestId('station-status')).toBeTruthy();
    expect(screen.getByText('Matheus Oliveira')).toBeTruthy();
    expect(screen.getByText('MO')).toBeTruthy();
    expect(screen.getByText('gpsViewer')).toBeTruthy();
    expect(screen.queryByText('chat')).toBeNull();
    expect(screen.getAllByTestId('info-list')).toHaveLength(2);
  });

  it('links the GPS card to the runtime-derived URL and hides chat by default', () => {
    guardState.user = makeUser();
    render(<AppSelector />);

    const hrefs = screen.getAllByRole('link').map((l) => l.getAttribute('href'));

    expect(hrefs).toEqual(['http://localhost:4001/']);
  });

  it('renders the radio card when radio is enabled', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_RADIO', 'true');
    guardState.user = makeUser();
    render(<AppSelector />);

    const hrefs = screen.getAllByRole('link').map((l) => l.getAttribute('href'));

    expect(hrefs).toEqual(['http://localhost:4001/', 'http://localhost:4003/']);
  });

  it('shows the radio card in development without the flag', () => {
    vi.stubEnv('NODE_ENV', 'development');
    guardState.user = makeUser();
    render(<AppSelector />);

    expect(screen.getByTestId('icon-radio')).toBeTruthy();
  });

  it('shows the chat card in development without the flag', () => {
    vi.stubEnv('NODE_ENV', 'development');
    guardState.user = makeUser();
    render(<AppSelector />);

    expect(screen.getByTestId('icon-chat')).toBeTruthy();
  });

  it('renders the chat card when chat is deployed', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_CHAT', 'true');
    guardState.user = makeUser();
    render(<AppSelector />);

    const hrefs = screen.getAllByRole('link').map((l) => l.getAttribute('href'));

    expect(hrefs).toEqual(['http://localhost:4001/', 'http://localhost:4002/']);
  });

  it('shows the users card only to admins', () => {
    guardState.user = makeUser({ role: 'admin' });
    render(<AppSelector />);

    const hrefs = screen.getAllByRole('link').map((l) => l.getAttribute('href'));
    expect(hrefs).toContain('/users');
  });

  it('renders a station information group wired to the daemon data', () => {
    guardState.user = makeUser();
    stationState.info = {
      stationName: 'pu2uit-3',
      domain: 'hermes.local',
      version: '1.2.3',
      uptime: 3725,
      callsign: 'PU2UIT',
      loading: false,
    };
    radioState.status = { frequency: 7100000, mode: 'USB', tx: false, power: 50 };

    render(<AppSelector />);

    const stationGroup = infoListProps.calls.find((call) =>
      call.items.some((item) => item.label === 'stationName'),
    );
    expect(stationGroup).toBeTruthy();

    const items = new Map(stationGroup!.items.map((item) => [item.label, item.value]));
    expect(items.get('stationName')).toBe('pu2uit-3');
    expect(items.get('callsign')).toBe('PU2UIT');
    expect(items.get('domain')).toBe('hermes.local');
    expect(items.get('version')).toBe('1.2.3');
    expect(items.get('uptime')).toBe('1h 2m');
  });

  it('shows the location map only when the station reports coordinates', () => {
    guardState.user = makeUser();

    const { rerender } = render(<AppSelector />);
    expect(screen.queryByTestId('location-map')).toBeNull();

    gpsState.position = {
      fix: '3d',
      latitude: -30.0346,
      longitude: -51.2177,
      altitude_m: 47,
      at: '2026-12-10T14:20:00.000Z',
      settings: {},
    };
    rerender(<AppSelector />);

    const map = screen.getByTestId('location-map');
    expect(map.getAttribute('href')).toBe('http://localhost:4001/');
    expect(map.textContent).toContain('-30.0346');
  });

  it('shows the station name and callsign in the navbar', () => {
    guardState.user = makeUser();
    stationState.info = {
      stationName: 'pu2uit-3',
      domain: null,
      version: null,
      uptime: null,
      callsign: 'PU2UIT',
      loading: false,
    };

    render(<AppSelector />);

    expect(screen.getByText('pu2uit-3 · PU2UIT')).toBeTruthy();
  });
});
