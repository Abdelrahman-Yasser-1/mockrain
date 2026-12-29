import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { composite, contrastRatio, relativeLuminance } from './contrast';
import { type DesignTokens, darkTokens, lightTokens } from './tokens';

const css = readFileSync('src/design/tokens.css', 'utf8');
const design = JSON.parse(
  readFileSync('../docs/specs/sky/tokens.json', 'utf8'),
) as Record<'dark' | 'light', DesignTokens>;

function declarations(block: string): Record<string, string> {
  return Object.fromEntries(
    Array.from(
      block.matchAll(/--md-([\w-]+)\s*:\s*([^;]+);/g),
      ([, key, value]) => [key ?? '', value?.trim() ?? ''] as const,
    ),
  );
}

const blocks = Array.from(css.matchAll(/:root[^{}]*\{([^{}]*)\}/g), (match) => ({
  selector: match[0].slice(0, match[0].indexOf('{')).trim(),
  tokens: declarations(match[1] ?? ''),
}));

const harborOnly = [
  'bg', 'inset', 'raised', 'border', 'sub', 'accent', 'wash', 'green', 'amber', 'red', 'shadow',
  'on-accent', 'sel', 'on-sel', 'track', 'sidebar', 'font', 'separator', 'separator-width',
  'focus-ring', 'focus-offset', 'method-get', 'method-delete', 'space-8', 'radius-4',
  'type-body-size', 'weight-600',
];

describe('S1 design tokens', () => {
  it('S1: uses the Sky scale', () => {
    for (const tokens of [darkTokens, lightTokens]) {
      expect([tokens.r1, tokens.r5, tokens.r6]).toEqual(['10px', '16px', '20px']);
      expect([tokens['fs-base'], tokens['fs-title'], tokens['fs-page']]).toEqual(['14px', '19px', '28px']);
      expect(tokens.ui).toMatch(/^Geist/);
      // Chrome on a Mac knows neither ui-monospace nor SF Mono. Without Menlo it draws code in Courier.
      expect(tokens.mono).toMatch(/^'Geist Mono', Menlo, /);
    }
  });

  it('AC-1: keeps CSS and JS values identical, dark by default and light on data-tone', () => {
    expect(blocks.map((block) => block.selector)).toEqual([':root', ":root[data-tone='light']"]);
    expect(blocks.map((block) => block.tokens)).toEqual([darkTokens, lightTokens]);
    expect(css).not.toContain('prefers-color-scheme');
    expect(css).toMatch(/:root \{\s*color-scheme: dark;/);
  });

  it('AC-1: gives both themes the same token names', () => {
    expect(Object.keys(lightTokens).sort()).toEqual(Object.keys(darkTokens).sort());
  });

  it('S1: takes every colour in both themes from the Sky design file', () => {
    for (const [theme, tokens] of [
      ['dark', darkTokens],
      ['light', lightTokens],
    ] as const) {
      expect(Object.keys(design[theme]).length, theme).toBeGreaterThan(20);
      for (const [name, value] of Object.entries(design[theme])) {
        expect(tokens[name as keyof DesignTokens], `${theme} ${name}`).toBe(value);
      }
    }
  });

  it('W1-AC-2: only Sky colours and shared shadows appear in app CSS', () => {
    for (const entry of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
      const file = entry.replaceAll('\\', '/');
      if (!file.endsWith('.css')) continue;
      const sheet = readFileSync('src/' + file, 'utf8');
      if (file === 'design/tokens.css') {
        const allowed = Object.values(design).flatMap((tone) => Object.values(tone).flatMap((value) => value.match(/#[\da-f]{3,8}/gi) ?? []));
        expect(sheet).not.toMatch(/rgba?\(\s*(?:242, 243, 255|25, 30, 51|178, 180, 255|73, 68, 212),/);
        for (const hex of sheet.match(/#[\da-f]{3,8}/gi) ?? []) expect(allowed).toContain(hex);
      } else {
        expect(sheet, file).not.toMatch(/(?:font(?:-size)?|border-radius): [\d.]+px|box-shadow: inset/);
        expect(sheet, file).not.toMatch(/#[\da-f]{3,8}\b|rgba?\(|hsla?\(/i);
      }
    }
  });

  it('W9: what lies behind a dialog gets darker in both tones, and stays in sight', () => {
    for (const [theme, tokens] of [['dark', darkTokens], ['light', lightTokens]] as const) {
      const behind = composite(tokens.scrim, tokens.panel);
      expect(relativeLuminance(behind), theme).toBeLessThan(relativeLuminance(tokens.panel));
      expect(behind, theme).not.toBe(composite(tokens.scrim, tokens.elev2));
    }
    for (const [file, name] of [['styles.css', 'overlay'], ['components/feedback.css', 'md-confirm-backdrop'], ['components/side-pane.css', 'md-side-backdrop'], ['commands/commands.css', 'commands-backdrop'], ['guide/guide.css', 'guide-tour-scrim']] as const) {
      expect(readFileSync(`src/${file}`, 'utf8'), name).toMatch(new RegExp(`\\.${name} \\{[^}]*background: var\\(--md-scrim\\)`));
    }
  });

  it('AC-3: deletes the Harbor-only tokens', () => {
    for (const tokens of [darkTokens, lightTokens]) {
      for (const name of harborOnly) expect(tokens).not.toHaveProperty(name);
    }
    expect(css).not.toMatch(/Harbor|4-signal\b/);
  });

  for (const [theme, tokens] of [
    ['dark', darkTokens],
    ['light', lightTokens],
  ] as const) {
    const surfaces = ['ink', 'panel', 'elev', 'elev2', 'input'] as const;
    const signals = ['live', 'machine', 'healthy', 'failed', 'mock', 'warn'] as const;
    function check(fg: keyof DesignTokens, bg: keyof DesignTokens, minimum = 4.5) {
      it(`S1: ${theme} ${fg} on ${bg} meets ${String(minimum)}:1`, () => {
        expect(contrastRatio(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(minimum);
      });
    }
    for (const bg of surfaces) {
      // White fields use the Sky control line. Raised controls need the stronger outline.
      check(bg === 'input' || bg === 'panel' ? 'control-border' : 'line3', bg, 3);
      for (const key of ['syntax-key', 'syntax-string', 'syntax-number'] as const) check(key, bg);
    }
    for (const bg of [...surfaces, ...signals.map((key) => `${key}-dim` as const)]) {
      for (const key of ['chalk', 'dim', 'faint', ...signals] as const) check(key, bg);
    }
    check('on-live', 'live');
    check('on-solid', 'solid');
    check('on-solid', 'solid-hover');
  }
});

describe('WCAG contrast', () => {
  it('AC-4: computes reference luminances, including both sRGB transfer branches', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBe(1);
    expect(relativeLuminance('#ff0000')).toBeCloseTo(0.2126, 6);
    expect(relativeLuminance('#0a0a0a')).toBeCloseTo(0.00303527, 8);
    expect(relativeLuminance('#808080')).toBeCloseTo(0.2158605, 7);
  });

  it('AC-4: returns 21 for black/white, 1 for equal colours and is symmetric', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
    expect(contrastRatio('#ffffff', '#000000')).toBe(21);
    expect(contrastRatio('#2d5f8e', '#2d5f8e')).toBe(1);
    expect(contrastRatio('#ff0000', '#ffffff')).toBeCloseTo(3.9985, 4);
  });

  it('AC-4: rejects unsupported or malformed colours instead of returning a false pass', () => {
    for (const value of ['red', '#fff', '#ffffff00', '#gg0000', '000000']) {
      expect(() => relativeLuminance(value)).toThrow('Expected an opaque six-digit hex colour');
    }
  });

  it('AC-4: paints a translucent tint over its backdrop before measuring it', () => {
    expect(composite('#AbCdEf', '#000000')).toBe('#abcdef');
    expect(composite('rgba(255, 255, 255, 0.5)', '#000000')).toBe('#808080');
    expect(() => composite('hsl(0 0% 0%)', '#000000')).toThrow(
      'Expected #rrggbb or rgba(r, g, b, a)',
    );
    expect(() => composite('rgba(0, 0, 0, 0.5)', 'black')).toThrow(
      'Expected an opaque six-digit hex colour',
    );
  });
});
