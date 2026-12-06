import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Guards the design tokens in global.css: both color schemes define the same
 * set, and every text/background pair the UI relies on clears its contrast
 * floor. A palette tweak that quietly makes secondary text unreadable fails
 * here instead of in someone's hand.
 */

const css = readFileSync(resolve(import.meta.dirname, '../src/styles/global.css'), 'utf8');

function blockAfter(marker: string): string {
  const start = css.indexOf(marker);
  if (start < 0) throw new Error(`global.css has no "${marker}"`);
  const open = css.indexOf('{', css.indexOf(':root', start));
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error('unbalanced braces');
}

function declarations(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1] as string, (m[2] as string).trim());
  return out;
}

const light = declarations(blockAfter(':root {'));
const dark = declarations(blockAfter('@media (prefers-color-scheme: dark)'));

type RGBA = [number, number, number, number];

function parse(value: string, scheme: Map<string, string>): RGBA {
  const v = value.trim();
  if (v.startsWith('--')) return parse(scheme.get(v) ?? '', scheme);
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) return parse(scheme.get(ref[1] as string) ?? '', scheme);
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1] as string, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = v.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) {
    const p = (rgba[1] as string).split(',').map((s) => parseFloat(s));
    return [p[0] as number, p[1] as number, p[2] as number, p[3] ?? 1];
  }
  throw new Error(`cannot parse color "${value}"`);
}

function over(fg: RGBA, bg: RGBA): RGBA {
  const a = fg[3];
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
}

function luminance([r, g, b]: RGBA): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string, scheme: Map<string, string>): number {
  const back = parse(bg, scheme);
  const front = over(parse(fg, scheme), back);
  const [hi, lo] = [luminance(front), luminance(back)].sort((a, b) => b - a) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('design tokens', () => {
  it('define the same set in light and dark', () => {
    expect([...dark.keys()].sort()).toEqual([...light.keys()].sort());
  });

  it('define every token the plan names', () => {
    for (const name of [
      '--bg-grouped', '--bg-cell', '--bg-cell-2', '--bg-elevated', '--bg-elevated-cell',
      '--label', '--label-2', '--label-3', '--label-4', '--separator', '--separator-opaque',
      '--fill', '--fill-2', '--fill-3', '--fill-4', '--tint', '--on-tint', '--tint-soft',
      '--protein', '--carbs', '--fat', '--fiber', '--sugar', '--red', '--gray',
    ]) {
      expect(light.has(name), `light ${name}`).toBe(true);
      expect(dark.has(name), `dark ${name}`).toBe(true);
    }
  });

  it('uses the Forest tint', () => {
    expect(light.get('--tint')?.toLowerCase()).toBe('#25643d');
    expect(dark.get('--tint')?.toLowerCase()).toBe('#5fc184');
  });

  for (const [name, scheme] of [['light', light], ['dark', dark]] as const) {
    describe(`contrast (${name})`, () => {
      it('label on cell ≥ 7', () => {
        expect(contrast('--label', '--bg-cell', scheme)).toBeGreaterThanOrEqual(7);
      });
      it('label on grouped ≥ 7', () => {
        expect(contrast('--label', '--bg-grouped', scheme)).toBeGreaterThanOrEqual(7);
      });
      it('label-2 on cell ≥ 4.5 (composited)', () => {
        expect(contrast('--label-2', '--bg-cell', scheme)).toBeGreaterThanOrEqual(4.5);
      });
      it('label-2 on grouped ≥ 4.5 (composited)', () => {
        expect(contrast('--label-2', '--bg-grouped', scheme)).toBeGreaterThanOrEqual(4.5);
      });
      it('tint on grouped ≥ 4.5', () => {
        expect(contrast('--tint', '--bg-grouped', scheme)).toBeGreaterThanOrEqual(4.5);
      });
      it('tint on cell ≥ 4.5', () => {
        expect(contrast('--tint', '--bg-cell', scheme)).toBeGreaterThanOrEqual(4.5);
      });
      it('on-tint on tint ≥ 4.5', () => {
        expect(contrast('--on-tint', '--tint', scheme)).toBeGreaterThanOrEqual(4.5);
      });
      it('red on cell ≥ 3', () => {
        expect(contrast('--red', '--bg-cell', scheme)).toBeGreaterThanOrEqual(3);
      });
    });
  }
});
