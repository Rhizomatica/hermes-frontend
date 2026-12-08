import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TripsPanel from './TripsPanel';
import type { Trip } from '@hermes/api';

/** Mutable hook state, swapped per test. */
const tripsState = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));

vi.mock('@/hooks/useTrips', () => ({
  useTrips: () => tripsState.current,
}));

const messages: Record<string, string> = {
  tripsTitle: 'Recorded trips',
  tripsClose: 'Close',
  tripsCloseCurrent: 'Close current trip',
  tripsCloseCurrentTitle: 'Close current trip?',
  tripsCloseCurrentAction: 'Close trip',
  tripsOpenTrip: 'Open trip',
  tripsOpenTripName: 'Trip name',
  tripsOpenTripNamePlaceholder: 'e.g. Field day',
  tripsOpenTripAction: 'Open trip',
  tripsCancel: 'Cancel',
  tripsEmpty: 'No recorded trips yet.',
};

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    if (key === 'tripsEnded') return `Ended ${values?.date}`;
    if (key === 'tripsPointCount') return `${values?.count} pts`;
    if (key === 'tripsInProgress') return 'In progress';
    return messages[key] ?? key;
  },
}));

vi.mock('@hermes/ui', () => ({
  ConfirmDialog: () => null,
  ErrorBanner: ({ message }: { message: string }) => <div role="alert">{message}</div>,
  InlineSpinner: ({ label }: { label?: string }) => <span>{label}</span>,
  LoadingSpinner: () => <div>loading</div>,
}));

const namedTrip: Trip = {
  id: 2,
  name: 'Field survey',
  started_at: '2026-08-12T10:00:00Z',
  ended_at: null,
  point_count: 8,
};

const unnamedTrip: Trip = {
  id: 1,
  name: '',
  started_at: '2026-08-11T10:00:00Z',
  ended_at: '2026-08-11T16:00:00Z',
  point_count: 5,
};

function state(overrides: Record<string, unknown> = {}) {
  return {
    trips: [],
    nextCursor: null,
    currentTrip: null,
    selectedTrip: null,
    points: [],
    loading: false,
    loadingPoints: false,
    loadingMore: false,
    error: null,
    closing: false,
    opening: false,
    refresh: vi.fn(),
    loadMore: vi.fn(),
    selectTrip: vi.fn(),
    openTrip: vi.fn().mockResolvedValue(true),
    closeCurrentTrip: vi.fn(),
    ...overrides,
  };
}

function renderPanel(role: 'operator' = 'operator') {
  return render(
    <TripsPanel
      onClose={vi.fn()}
      onViewTrip={vi.fn()}
      onTripClosed={vi.fn()}
      role={role}
    />,
  );
}

/** The `formatWhen`/`Intl` string the panel uses for a timestamp. */
function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

describe('TripsPanel', () => {
  beforeEach(() => {
    tripsState.current = state();
  });

  it('renders the trip name as the row title', () => {
    tripsState.current = state({ trips: [namedTrip], currentTrip: namedTrip });
    renderPanel();

    const title = screen.getByText('Field survey');
    expect(title.getAttribute('title')).toBe('Field survey');
    expect(screen.getByText(/8 pts/)).toBeTruthy();
  });

  it('falls back to the start time when an older daemon sends no name', () => {
    tripsState.current = state({ trips: [unnamedTrip] });
    renderPanel();

    const fallback = formatWhen(unnamedTrip.started_at);
    const title = screen.getByText(fallback);
    expect(title.getAttribute('title')).toBe(fallback);
    expect(screen.getByText(/5 pts/)).toBeTruthy();
  });

  it('offers opening a named trip when none is open', async () => {
    const openTrip = vi.fn().mockResolvedValue(true);
    tripsState.current = state({ openTrip });
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Open trip' }));

    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: '  Field day  ' },
    });
    fireEvent.submit(screen.getByLabelText('Trip name').closest('form')!);

    await waitFor(() => expect(openTrip).toHaveBeenCalledWith('Field day'));
  });
});
