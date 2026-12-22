import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SystemPowerCard from './SystemPowerCard';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('lucide-react', () => ({
  Power: () => <span data-testid="icon-power" />,
  RotateCcw: () => <span data-testid="icon-reboot" />,
}));

vi.mock('@hermes/ui', () => ({
  ConfirmDialog: ({
    open,
    title,
    confirmLabel,
    onConfirm,
    onCancel,
  }: {
    open: boolean;
    title: string;
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
  }) =>
    open ? (
      <div data-testid="confirm-dialog">
        <span>{title}</span>
        <span>{confirmLabel}</span>
        <button type="button" onClick={onConfirm}>
          confirm
        </button>
        <button type="button" onClick={onCancel}>
          cancel
        </button>
      </div>
    ) : null,
  ErrorBanner: ({ message }: { message: string }) => (
    <div data-testid="error-banner">{message}</div>
  ),
}));

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SystemPowerCard', () => {
  it('renders the restart and shut down actions', () => {
    render(<SystemPowerCard />);

    expect(screen.getByRole('button', { name: 'reboot' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'shutdown' })).toBeTruthy();
    expect(screen.queryByTestId('confirm-dialog')).toBeNull();
  });

  it('confirms a reboot and posts to /api/system/reboot', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 202 });
    render(<SystemPowerCard />);

    fireEvent.click(screen.getByRole('button', { name: 'reboot' }));
    expect(screen.getByText('rebootTitle')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/system/reboot', {
        method: 'POST',
      });
    });
    expect(screen.getByText('rebooting')).toBeTruthy();
  });

  it('confirms a shutdown and posts to /api/system/shutdown', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 202 });
    render(<SystemPowerCard />);

    fireEvent.click(screen.getByRole('button', { name: 'shutdown' }));
    expect(screen.getByText('shutdownTitle')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/system/shutdown', {
        method: 'POST',
      });
    });
    expect(screen.getByText('shuttingDown')).toBeTruthy();
  });

  it('surfaces the daemon error and keeps the dialog closed', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ message: 'Forbidden' }),
    });
    render(<SystemPowerCard />);

    fireEvent.click(screen.getByRole('button', { name: 'reboot' }));
    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() => {
      expect(screen.getByTestId('error-banner')).toBeTruthy();
    });
    expect(screen.getByText('Forbidden')).toBeTruthy();
    expect(screen.queryByText('rebooting')).toBeNull();
  });
});
