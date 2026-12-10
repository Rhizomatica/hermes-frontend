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
 * bg-background and the PageShell gradient diverge between apps.
 */
describe('theme tokens', () => {
  it('defines the branded tokens in the shared stylesheet', () => {
    const theme = readSharedTheme();
    expect(theme).toContain('--background: #e6e5e5;');
    expect(theme).toContain('--foreground: #0f172a;');
    expect(theme).toContain('--background: #0f172a;');
    expect(theme).toContain('--foreground: #e2e8f0;');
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
