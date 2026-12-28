import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Spectrum from './Spectrum';

const { subscribe, subscribeBinary } = vi.hoisted(() => ({
  subscribe: vi.fn(),
  subscribeBinary: vi.fn(),
}));
vi.mock('@hermes/shared-auth', () => ({ useWebSocket: () => ({ subscribe, subscribeBinary }) }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('requests the station stream as well as registering the local decoder', () => {
  const stop = vi.fn();
  const detach = vi.fn();
  subscribe.mockReturnValue(stop);
  subscribeBinary.mockReturnValue(detach);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    createImageData: vi.fn(),
  } as unknown as CanvasRenderingContext2D);

  const { rerender, unmount } = render(<Spectrum />);
  expect(subscribeBinary).toHaveBeenCalledWith(3, expect.any(Function));
  expect(subscribe).toHaveBeenCalledWith('radio.spectrum.rx', expect.any(Function));
  rerender(<Spectrum kind={4} />);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(detach).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('img', { name: 'txInput' })).toBeTruthy();
  expect(subscribeBinary).toHaveBeenCalledWith(4, expect.any(Function));
  expect(subscribe).toHaveBeenCalledWith('radio.spectrum.tx', expect.any(Function));
  rerender(<Spectrum kind={4} audio={null} />);
  expect(screen.getByText('noTxMic')).toBeTruthy();
  expect(subscribe).toHaveBeenCalledTimes(2);
  unmount();
  expect(stop).toHaveBeenCalledTimes(2);
  expect(detach).toHaveBeenCalledTimes(2);
});
