import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * Components take their colors from the design tokens (styles/global.css) so
 * light mode, dark mode and the Forest tint all stay one decision. A literal hex
 * or rgb() in a .tsx file is a color that will not follow the theme.
 *
 * Allowed: tests, and the few places that genuinely are not theme colors — the
 * brand glyphs of third-party logos (see ALLOWED).
 */

const SRC = resolve(import.meta.dirname, '../src');

// File → why a literal color is legitimate there.
const ALLOWED: Record<string, string> = {
  // The Google Play glyph is a trademarked multi-color logo.
  'components/shell/GuestFooter.tsx': 'Google Play brand colors',
};

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;

describe('no hard-coded colors in components', () => {
  const files = walk(SRC)
    .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
    .map((f) => relative(SRC, f));

  it('scans something', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  for (const file of files) {
    if (ALLOWED[file]) continue;
    it(`${file} uses tokens only`, () => {
      const lines = readFileSync(join(SRC, file), 'utf8').split('\n');
      const hits = lines
        // Comments name issues (#410) and talk about colors; only code and strings count.
        .map((line, i) => ({ line: line.replace(/(^|[^:])\/\/.*$/, '$1').replace(/^\s*\*.*$/, ''), n: i + 1 }))
        // `#` also starts a fragment (href="#main") and a hash-route; require a hex run of 3/4/6/8.
        .filter(({ line }) => {
          const m = line.match(COLOR);
          if (!m) return false;
          const hex = m[0].startsWith('#') ? m[0].slice(1) : '';
          return !hex || [3, 4, 6, 8].includes(hex.replace(/\b$/, '').length);
        })
        .map(({ line, n }) => `${n}: ${line.trim()}`);
      expect(hits).toEqual([]);
    });
  }
});
