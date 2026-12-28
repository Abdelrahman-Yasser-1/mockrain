import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

describe('T17.K3 the titles of the shared parts', () => {
  it('K3-AC-10: look the same on every page, whatever that page does with its own headings', () => {
    for (const [part, sheet, title] of [
      ['EmptyState', 'display', '.md-empty-state .md-empty-title'],
      ['ResponsePanel', 'response-panel', '.md-response-head .md-response-title'],
    ] as const) {
      const css = readFileSync(`src/components/${sheet}.css`, 'utf8');
      // Two classes win over `.signal-home h2` or `.modal h2`. A rule for the bare level does not.
      const rule = css.split('}').find((item) => item.trim().startsWith(`${title} {`)) ?? '';
      expect(rule, title).toMatch(/font-size: .*color: /);
      expect(css).not.toMatch(/\bh[1-6]\b/);
      expect(readFileSync(`src/components/${part}.tsx`, 'utf8')).toContain(`className="${title.split('.').at(-1) ?? ''}"`);
    }
  });
});
