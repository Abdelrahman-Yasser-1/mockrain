import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(join(import.meta.dirname, '..', file), 'utf8');

/* Component tests have no layout, so these keep broad rules off markup they were not written for. */
describe('rules shared by accident', () => {
  it('keeps the response tree rows off the list of saved requests', () => {
    expect(read('requests/requests.css')).toMatch(/\.runner-tree li \{\s*display: flex/);
    expect(read('requests/CollectionsPane.tsx')).not.toContain('runner-tree');
  });

  it('lets the state shape keep its colour in the title bar', () => {
    expect(read('yard/yard.css')).toMatch(/\.signal-title \.signal-state span \{\s*color: inherit/);
  });

  it('leaves checkboxes out of the text field look in key and value rows', () => {
    expect(read('components/key-value.css')).toContain('.md-key-value input:where(:not(.md-check))');
  });

  it('puts each Set up choice on one row with its label', () => {
    expect(read('guide/Onboarding.tsx')).toMatch(/<label key=\{choice\.id\} className="check">/);
  });
});

it('W1-AC-1: filled buttons keep white text and change fill on hover', () => {
  const base = read('ui/base.css');
  expect(base).toMatch(/button\.primary \{[^}]*var\(--md-solid\)[^}]*var\(--md-on-solid\)/);
  expect(base).toMatch(/button\.primary:hover[^}]*var\(--md-solid-hover\)/);
  expect(base).toMatch(/:where\(button:hover[^}]*\scolor: var\(--md-live\)/);
  expect(base).toMatch(/button\.ghost:hover[^}]*var\(--md-live-dim\)/);
});

it('W1-AC-1: selected routes and list rows use the accent tint', () => {
  for (const file of ['mocks/mocks.css', 'components/selection.css']) {
    expect(read(file)).toMatch(/selected='true'\] \{\s*background: var\(--md-live-dim\)/);
  }
});

it('W1-AC-1: the route column keeps its soft background below a short list', () => {
  expect(read('mocks/mocks.css')).toMatch(/\.mocks-routes \{[^}]*background: var\(--md-ink\)/);
});
