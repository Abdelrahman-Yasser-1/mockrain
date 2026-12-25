import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { darkTokens, lightTokens } from '../design/tokens';

const css = readFileSync(join(__dirname, 'tabs.css'), 'utf8');

/** The rule that styles one selector's `:focus-visible`, as written in tabs.css. */
function focusRule(selector: string): string {
  const rule = css.split('}').find((block) => block.split('{')[0]?.includes(selector));
  return rule ?? '';
}

it('AC-M23: UX-22 a focused tab draws its ring inside itself, so the scrolling strip cannot clip it', () => {
  const rule = focusRule('.md-tab:focus-visible');
  expect(rule).toContain('box-shadow: var(--md-shadow-focus)');
  for (const tone of [darkTokens, lightTokens]) expect(tone['shadow-focus']).toMatch(/^inset /);
  expect(rule).not.toMatch(/var\(--md-focus\)/);
});
