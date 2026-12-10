import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const APPS = ['hermes-shell', 'hermes-gps', 'hermes-chat-final', 'hermes-radio'];

/**
 * Shared packages render Tailwind classes too. If an app's content globs miss
 * one of them, those classes are never generated: the navbar circles collapse,
 * hovers fall back to whatever another file happens to emit, etc.
 */
const REQUIRED_GLOBS = [
  '../../packages/ui/src/**/*.{ts,tsx}',
  '../../packages/shared-auth/src/**/*.{ts,tsx}',
];

describe('tailwind content globs', () => {
  it('scan every shared package in every app', () => {
    for (const app of APPS) {
      const config = readFileSync(
        resolve(process.cwd(), 'apps', app, 'tailwind.config.ts'),
        'utf8',
      );
      for (const glob of REQUIRED_GLOBS) {
        expect(config, `${app} must scan ${glob}`).toContain(glob);
      }
    }
  });
});
