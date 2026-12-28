import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const selectors = (file: string): string[] =>
  [...readFileSync(`src/content/${file}`, 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)]
    .map(([, selector = '']) => selector.trim().replaceAll(/\s+/g, ' '))
    .filter((selector) => !selector.startsWith('@'));

describe('T17.K3 the styles of Data and Content', () => {
  it('K3-AC-9: what styles the parts of both is in the file that both load', () => {
    // Only Content loads entries.css. A rule there for a part of Data would change Data once Content was open.
    expect(selectors('entries.css').filter((selector) => !selector.includes('.entries-'))).toEqual([]);
    expect(selectors('content.css')).toContain('.content-table > .md-tab-panel:not([hidden])');
  });
});
