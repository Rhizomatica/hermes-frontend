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

it.each([
  [76, 28], // Two lines of TX warnings on an 800 × 480 display.
  [100, 40],
  [200, 124],
])('keeps scrolling history on a %i px canvas, including gaps on packet loss', (height, historyRows) => {
  let tick!: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { tick = fn; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(performance, 'now').mockReturnValue(10);
  vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(height);
  const rows: number[][] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: ({ data }: ImageData) => rows.push(Array.from(data.filter((_, i) => i % 4 === 3))),
    fillRect: vi.fn(), fillText: vi.fn(), beginPath: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), clearRect: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  subscribe.mockReturnValue(vi.fn());
  subscribeBinary.mockReturnValue(vi.fn());
  const { unmount } = render(<Spectrum />);
  const handler = subscribeBinary.mock.calls[subscribeBinary.mock.calls.length - 1][1];
  const payload = new ArrayBuffer(14);
  const view = new DataView(payload);
  view.setUint16(0, 1, true);
  view.setFloat32(6, 12, true);
  handler({ sampleRate: 48000, payload });
  tick(16);
  tick(33);
  tick(50);
  tick(350);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveLength(historyRows);
  expect(rows[0][0]).toBe(255);
  expect(rows[1].slice(0, 2)).toEqual([175, 255]);
  expect(rows[2].slice(0, 8)).toEqual([0, 0, 0, 0, 0, 0, 175, 255]);
  unmount();
});
