import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(process.cwd(), 'apps/hermes-shell/src');

function loadMessages(locale: string): Record<string, unknown> {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'apps/hermes-shell/messages', `${locale}.json`), 'utf8'),
  );
}

/** Flatten a message object into dotted `namespace.key` paths. */
function flatten(obj: Record<string, unknown>, prefix = ''): Set<string> {
  const out = new Set<string>();
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const child of flatten(value as Record<string, unknown>, path)) out.add(child);
    } else {
      out.add(path);
    }
  }
  return out;
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(extname(full)) && !/\.test\.(ts|tsx)$/.test(full)
      ? [full]
      : [];
  });
}

/**
 * Guards against the "MISSING_MESSAGE" failure mode: a component calls
 * `useTranslations('ns')` and `t('key')`, but the key is absent from (or
 * drifted between) the message bundles. Fails in CI instead of at runtime.
 */
describe('shell translation messages', () => {
  const en = loadMessages('en');
  const pt = loadMessages('pt');
  const enKeys = flatten(en);
  const ptKeys = flatten(pt);

  it('keeps the English and Portuguese bundles in sync', () => {
    const onlyEn = [...enKeys].filter((key) => !ptKeys.has(key)).sort();
    const onlyPt = [...ptKeys].filter((key) => !enKeys.has(key)).sort();
    expect(onlyEn, 'keys missing from pt.json').toEqual([]);
    expect(onlyPt, 'keys missing from en.json').toEqual([]);
  });

  it('resolves every static t() key used by a component', () => {
    const missing: string[] = [];

    for (const file of walk(SRC)) {
      const source = readFileSync(file, 'utf8');
      const namespaceBindings = new Map<string, string>();

      for (const match of source.matchAll(
        /const\s+([A-Za-z0-9_]+)\s*=\s*useTranslations\(\s*['"]([A-Za-z0-9-]+)['"]\s*\)/g,
      )) {
        namespaceBindings.set(match[1], match[2]);
      }

      for (const [variable, namespace] of namespaceBindings) {
        const keyRegex = new RegExp(`\\b${variable}\\(\\s*['"]([^'"]+)['"]`, 'g');
        for (const keyMatch of source.matchAll(keyRegex)) {
          const path = `${namespace}.${keyMatch[1]}`;
          if (!enKeys.has(path)) missing.push(`${file}: ${path}`);
        }
      }
    }

    expect(missing, 't() keys that do not exist in en.json').toEqual([]);
  });
});
