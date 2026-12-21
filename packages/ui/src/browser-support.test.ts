// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The station's touchscreen browser is Chromium 87 (Qt 5 WebEngine). Next.js
 * builds for Chrome 111 or newer unless told otherwise, and the page then
 * stops at the first piece of syntax the browser cannot read.
 */
const KIOSK_BROWSER = 'chrome 87';
const APPS = ['hermes-shell', 'hermes-gps', 'hermes-chat-final', 'hermes-radio'];
const root = path.resolve(__dirname, '../../..');
const require = createRequire(import.meta.url);

describe('support for the touchscreen browser', () => {
  it.each(APPS)('%s is built for Chrome 87', (app) => {
    const { getSupportedBrowsers } = require('next/dist/build/get-supported-browsers');
    expect(getSupportedBrowsers(path.join(root, 'apps', app), false)).toContain(KIOSK_BROWSER);
  });

  it('uses no :where() in the shared theme', () => {
    const css = readFileSync(path.join(root, 'packages/tailwind-config/theme.css'), 'utf8');
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toContain(':where(');
  });
});

describe('Array.prototype.at', () => {
  const original = Object.getOwnPropertyDescriptor(Array.prototype, 'at')!;
  afterEach(() => {
    Object.defineProperty(Array.prototype, 'at', original);
    vi.resetModules();
  });

  it('is added where it is missing, and works as the built-in', async () => {
    const list = ['a', 'b', 'c'];
    const indexes = [0, 2, 3, -1, -3, -4, 1.7, -1.7, NaN];
    const expected = indexes.map((i) => list.at(i));
    delete (Array.prototype as { at?: unknown }).at;
    await import('./polyfills');
    expect(Object.getOwnPropertyDescriptor(Array.prototype, 'at')!.value).not.toBe(original.value);
    expect(indexes.map((i) => list.at(i))).toEqual(expected);
    expect(Object.keys(Array.prototype)).toEqual([]);
  });
});
