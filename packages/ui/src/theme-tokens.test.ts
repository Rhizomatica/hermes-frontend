import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const APPS = ['hermes-shell', 'hermes-gps', 'hermes-chat-final', 'hermes-radio'];

function readGlobals(app: string): string {
  return readFileSync(resolve(process.cwd(), 'apps', app, 'src/app/globals.css'), 'utf8');
}

function block(css: string, selector: ':root' | '.dark'): string {
  const escaped = selector.replace('.', '\\.');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`Missing ${selector} block`);
  return match[1];
}

function token(css: string, selector: ':root' | '.dark', name: string): string {
  const match = block(css, selector).match(new RegExp(`${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`Missing ${name} in ${selector}`);
  return match[1].trim();
}

function themeOf(app: string) {
  const css = readGlobals(app);
  return {
    lightBackground: token(css, ':root', '--background'),
    lightForeground: token(css, ':root', '--foreground'),
    darkBackground: token(css, '.dark', '--background'),
    darkForeground: token(css, '.dark', '--foreground'),
  };
}

/**
 * The apps are separate Next builds, so the theme variables are duplicated in
 * each globals.css. If one drifts, `bg-background` and the PageShell gradient
 * end on a different colour per app. Keep them identical.
 */
describe('theme tokens', () => {
  it('have the branded light background', () => {
    expect(themeOf('hermes-shell').lightBackground).toBe('#e6e5e5');
  });

  it('are identical in every workspace app', () => {
    const reference = themeOf('hermes-shell');
    for (const app of APPS) {
      expect(themeOf(app), `${app} theme tokens`).toEqual(reference);
    }
  });
});
