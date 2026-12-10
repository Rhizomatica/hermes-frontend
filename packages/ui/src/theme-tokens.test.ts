import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const APPS = ['hermes-shell', 'hermes-gps', 'hermes-chat-final', 'hermes-radio'];
const IMPORT = "@import '@hermes/tailwind-config/theme.css';";

function readGlobals(app: string): string {
  return readFileSync(resolve(process.cwd(), 'apps', app, 'src/app/globals.css'), 'utf8');
}

function readSharedTheme(): string {
  return readFileSync(
    resolve(process.cwd(), 'packages/tailwind-config/theme.css'),
    'utf8',
  );
}

/**
 * Theme tokens live once in packages/tailwind-config/theme.css. Apps must
 * import that file instead of redefining --background/--foreground, otherwise
 * bg-background and the page surfaces diverge between apps.
 */
describe('theme tokens', () => {
  const theme = readSharedTheme();

  it('defines the unified light and dark palettes', () => {
    // Light
    expect(theme).toContain('--background: #f7f8fa;');
    expect(theme).toContain('--card: #ffffff;');
    expect(theme).toContain('--foreground: #1f2937;');
    expect(theme).toContain('--border: #e2e8f0;');
    expect(theme).toContain('--primary: #b45309;');

    // Dark
    expect(theme).toContain('--background: #161b22;');
    expect(theme).toContain('--card: #1f2937;');
    expect(theme).toContain('--foreground: #f3f4f6;');
    expect(theme).toContain('--border: #374151;');
    expect(theme).toContain('--primary: #f6a04d;');
  });

  it('defines the shared brand and semantic state colours', () => {
    expect(theme.match(/--brand: #f28c28;/g)).toHaveLength(2);
    expect(theme).toContain('--success: #15803d;');
    expect(theme).toContain('--warning: #a16207;');
    expect(theme).toContain('--error: #b91c1c;');
    expect(theme).toContain('--success: #4ade80;');
    expect(theme).toContain('--warning: #fbbf24;');
    expect(theme).toContain('--error: #f87171;');
  });

  it('gives every colour token an rgb twin for opacity modifiers', () => {
    const declared = [...theme.matchAll(/^\s*--([a-z-]+):\s*#[0-9a-f]{6};$/gm)]
      .map((match) => match[1])
      .filter((name) => !name.endsWith('-rgb'));

    for (const name of declared) {
      expect(theme, `--${name} needs --${name}-rgb for bg-*/opacity`).toContain(
        `--${name}-rgb:`,
      );
    }
  });

  it('is imported by every workspace app, which does not redefine tokens', () => {
    for (const app of APPS) {
      const css = readGlobals(app);
      expect(css, `${app} must import the shared theme`).toContain(IMPORT);
      expect(css, `${app} must not redefine --background`).not.toContain('--background:');
      expect(css, `${app} must not redefine --foreground`).not.toContain('--foreground:');
    }
  });
});
