import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { contrastRatio } from '../design/contrast';
import { darkTokens, lightTokens } from '../design/tokens';

import { editorTheme } from './theme';

describe.each([['light', false, lightTokens], ['dark', true, darkTokens]] as const)('W9: the JSON editor in %s', (_tone, dark, tokens) => {
  const theme = editorTheme(dark);
  const ruled = (token: string): string => `#${theme.rules.find((rule) => rule.token === token)?.foreground ?? ''}`;

  it('W9: has the background, the text and the colours of the app', () => {
    expect(theme.base).toBe(dark ? 'vs-dark' : 'vs');
    expect(theme.colors['editor.background']).toBe(tokens.panel);
    expect(theme.colors['editor.foreground']).toBe(tokens.chalk);
    expect(ruled('string.key.json')).toBe(tokens['syntax-key']);
    expect(ruled('string.value.json')).toBe(tokens['syntax-string']);
    expect(ruled('number')).toBe(tokens['syntax-number']);
    expect(ruled('keyword.json')).toBe(tokens['syntax-number']);
  });

  it('K3-AC-7: draws brackets in the colour of the text, also when the editor colours them by depth', () => {
    for (const depth of [1, 2, 3, 4, 5, 6] as const) expect(theme.colors[`editorBracketHighlight.foreground${depth}`]).toBe(tokens.chalk);
  });

  it('W9: has text that can be read (WCAG AA)', () => {
    for (const rule of theme.rules) expect(contrastRatio(`#${rule.foreground}`, tokens.panel), rule.token).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.colors['editorLineNumber.foreground'], tokens.panel)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('W9: the editor uses its theme', () => {
  it('W9: defines both tones and keeps the brackets in the colour of the text', () => {
    const adapter = readFileSync('src/editor/monacoAdapter.ts', 'utf8');
    expect(adapter).toContain('defineTheme(themeName(dark), editorTheme(dark))');
    expect(adapter).toContain('bracketPairColorization: { enabled: false }');
    expect(adapter).not.toMatch(/'vs(-dark)?'/);
  });
});
