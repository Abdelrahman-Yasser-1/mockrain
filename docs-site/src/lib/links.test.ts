import { describe, expect, it } from 'vitest';
import { remarkGuideLinks } from './guide-source';
import { addresses, deadLinks, docsPages, guidePages, screens } from './pages';

const known = addresses();

describe('W8-AC-1: every link of the site opens a page', () => {
  it.each([...guidePages(), ...docsPages(), ...screens()].map((page) => [page.file, page] as const))('%s', (_file, page) => {
    expect(deadLinks(page, known)).toEqual([]);
  });

  it('fails for a link without a target, in the guide, in a page of the site and on a screen', () => {
    expect(deadLinks({ file: '../guide/x.md', text: 'See [Gone](./gone.md) and [Connect](./connect.md).' }, known)).toEqual(['./gone.md']);
    expect(deadLinks({ file: 'content/docs/x.mdx', text: 'See [Gone](/docs/gone) and [CLI](/docs/package/cli).' }, known)).toEqual(['/docs/gone']);
    expect(deadLinks({ file: 'src/app/x.tsx', text: '<Link href="/doc">Docs</Link> <Link href="/docs">Docs</Link>' }, known)).toEqual(['/doc']);
    expect(deadLinks({ file: 'src/app/x.tsx', text: '<a href="#start">Go</a> <a href="#gone">Go</a> <p id="start">' }, known)).toEqual(['#gone']);
    expect(deadLinks({ file: 'src/app/x.tsx', text: "{ url: '/docs' }, { href: '/#download' }, { href: '/#gone' }, { href: '/gone' }" }, known)).toEqual(['/#gone', '/gone']);
  });

  it('gives a link between guide pages its address on the site, which llms.txt keeps too', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'list', children: [{ type: 'link', url: './connect.md', children: [] }] },
        { type: 'link', url: 'https://example.com/a.md', children: [] },
      ],
    };
    remarkGuideLinks()(tree);
    expect(JSON.stringify(tree)).toContain('"url":"/docs/guide/connect"');
    expect(JSON.stringify(tree)).toContain('"url":"https://example.com/a.md"');
  });
});
