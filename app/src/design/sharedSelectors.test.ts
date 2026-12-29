import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(join(import.meta.dirname, '..', file), 'utf8');

const names = (body = '') => body.split(';').map((line) => line.split(':')[0]?.trim() ?? '').filter((name) => name !== '');

/* Component tests have no layout, so these keep broad rules off markup they were not written for. */
describe('rules shared by accident', () => {
  it('keeps the response tree rows off the list of saved requests', () => {
    expect(read('requests/requests.css')).toMatch(/\.runner-tree li \{\s*display: flex/);
    expect(read('requests/RequestTree.tsx')).not.toContain('runner-tree');
  });

  it('leaves checkboxes out of the text field look in key and value rows', () => {
    expect(read('components/key-value.css')).toContain('.md-key-value input:where(:not(.md-check))');
  });

  it('puts each Set up choice on one row with its label', () => {
    expect(read('guide/Onboarding.tsx')).toMatch(/<label key=\{choice\.id\} className="check">/);
  });
});

it('S1: filled buttons keep contrasting text and change fill on hover', () => {
  const base = read('ui/base.css');
  expect(base).toMatch(/button\.primary \{[^}]*var\(--md-solid\)[^}]*var\(--md-on-solid\)/);
  expect(base).toMatch(/button\.primary:hover[^}]*var\(--md-solid-hover\)/);
  expect(base).toMatch(/:where\(button:hover[^}]*\scolor: var\(--md-chalk\)/);
  expect(base).toMatch(/button\.ghost:hover[^}]*var\(--md-live-dim\)/);
});

it('W1-AC-1: selected routes and list rows use the accent tint', () => {
  for (const file of ['components/tree.css', 'components/selection.css']) {
    expect(read(file)).toMatch(/selected='true'\] \{\s*background: var\(--md-live-dim\)/);
  }
});

it('W9: headings and column names are written as in the design, not in capitals', () => {
  for (const name of readdirSync(join(import.meta.dirname, '..'), { recursive: true, encoding: 'utf8' })) {
    if (name.endsWith('.css')) expect(read(name), name).not.toContain('text-transform: uppercase');
  }
});

it('W9: a link has the colour of the app, also where no rule names it', () => {
  expect(read('styles.css')).toMatch(/:where\(a\) \{\s*color: var\(--md-live\)/);
});

it('W1-AC-1: the route column keeps its soft background below a short list', () => {
  expect(read('components/side-pane.css')).toMatch(/\.md-side-pane \{[^}]*background: var\(--md-ink\)/);
});

it('W9: the column names of key and value tables stand over their values', () => {
  expect(read('components/key-value.css')).toMatch(/\.md-key-value th \{[^}]*text-align: start/);
});

it('W9: a radio that is off stays unseen over its label, so a chosen response keeps its look', () => {
  expect(read('ui/controls.css')).toMatch(/\.md-radio:disabled:not\(\.md-seg-input\)/);
});

it('W9: a rule for a narrow window comes after the rule it changes, or the wide one wins', () => {
  for (const name of readdirSync(join(import.meta.dirname, '..'), { recursive: true, encoding: 'utf8' })) {
    if (!name.endsWith('.css')) continue;
    const sheet = read(name).replaceAll(/\/\*[\s\S]*?\*\//g, '');
    const narrow = [...sheet.matchAll(/@media \(max-width[^{]*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
    for (const block of narrow) {
      const later = sheet.slice(block.index + block[0].length).replaceAll(/@(?:media|container|supports)[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
      const plain = new Map([...later.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule) => [rule[1]?.trim(), names(rule[2])]));
      for (const rule of (block[1] ?? '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const lost = names(rule[2]).filter((property) => plain.get(rule[1]?.trim())?.includes(property));
        expect(lost, `${name}: ${rule[1]?.trim() ?? ''}`).toEqual([]);
      }
    }
  }
});
