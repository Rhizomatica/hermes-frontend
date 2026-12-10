import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const APPS = ['hermes-shell', 'hermes-gps', 'hermes-chat-final', 'hermes-radio'];
const SHARED = ['packages/ui/src', 'packages/shared-auth/src'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.css']);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      return entry === '.next' || entry === 'node_modules' ? [] : walk(full);
    }
    return EXTENSIONS.has(extname(full)) ? [full] : [];
  });
}

const files = [
  ...APPS.flatMap((app) => walk(resolve(process.cwd(), 'apps', app, 'src'))),
  ...SHARED.flatMap((dir) => walk(resolve(process.cwd(), dir))),
].filter((file) => !file.endsWith('.test.ts') && !file.endsWith('.test.tsx'));

/**
 * The design system is enforced, not documented. These checks keep components
 * on semantic tokens so a palette change never needs a component-by-component
 * audit again.
 */
describe('design token usage', () => {
  it('scans the four production apps and the shared packages', () => {
    expect(files.length).toBeGreaterThan(50);
    for (const app of APPS) {
      expect(files.some((file) => file.includes(`/apps/${app}/`))).toBe(true);
    }
  });

  it('does not use raw Tailwind palette utilities in components', () => {
    const palette =
      /\b(?:bg|text|border|ring|divide|from|via|to|shadow|accent|fill|stroke|outline|decoration)-(?:white|black|gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d/;

    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      const offending = source
        .split('\n')
        .map((line, index) => ({ line, index: index + 1 }))
        .filter(({ line }) => palette.test(line));

      expect(
        offending.map(({ index, line }) => `${file}:${index}: ${line.trim()}`),
        'use semantic tokens (bg-card, text-muted-foreground, border-border, ...)',
      ).toEqual([]);
    }
  });

  it('does not hardcode hex colours outside the token files', () => {
    const hex = /#[0-9a-fA-F]{3,8}\b/;
    for (const file of files) {
      if (file.endsWith('theme.css')) continue;
      const source = readFileSync(file, 'utf8');
      expect(hex.test(source), `${file} should use a CSS variable or token`).toBe(
        false,
      );
    }
  });
});
