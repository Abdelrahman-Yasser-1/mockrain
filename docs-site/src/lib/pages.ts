import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { guideDir, guidePageId } from './guide-source';

/** What the tests read of the site's folders. They run from `docs-site/`, like the build. */
export type SitePage = Readonly<{ file: string; text: string }>;

const read = (folder: string, kind: string): SitePage[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith(kind))
    .sort()
    .map((name) => ({ file: join(folder, name).replaceAll('\\', '/'), text: readFileSync(join(folder, name), 'utf8') }));

export const guidePages = (): SitePage[] => read(guideDir, '.md');
export const docsPages = (): SitePage[] => read('content/docs', '.mdx');
export const screens = (): SitePage[] => read('src', '.tsx');

/** Every address of the site that a page can link to. */
export function addresses(): Set<string> {
  const docs = docsPages().map(({ file }) => `/${file.slice('content/'.length).replace(/(?:\/index)?\.mdx$/, '')}`);
  const guide = guidePages().map(({ file }) => `/docs/guide/${guidePageId(file)}`);
  const texts = ['/llms.txt', '/llms-full.txt'].filter((path) => existsSync(join('src/app', path, 'route.ts')));
  return new Set(['/', ...docs, ...guide, ...texts]);
}

const firstPage = () => readFileSync('src/app/(home)/page.tsx', 'utf8');

const withoutCode = (text: string) => text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '`');

/** The links of a page that open nothing on the site. Links to other sites are left alone. */
export function deadLinks({ file, text }: SitePage, known: ReadonlySet<string>): string[] {
  const inGuide = file.startsWith(guideDir);
  const links = file.endsWith('.tsx')
    ? [...text.matchAll(/\bhref="([^"]+)"|\b(?:href|url): '([^']+)'/g)]
    : [...withoutCode(text).matchAll(/\]\(([^)\s]+)\)|\bhref="([^"]+)"/g)];
  return links
    .map((match) => match[1] ?? match[2] ?? '')
    .filter((to) => !/^https?:/.test(to))
    .filter((to) => {
      const guide = /^\.\/([\w-]+)\.md$/.exec(to)?.[1];
      if (inGuide) return guide === undefined || !known.has(`/docs/guide/${guide}`);
      // A link inside one page needs its target in that page.
      if (to.startsWith('#')) return !text.includes(`id="${to.slice(1)}"`);
      // The first page is the only one that others link into.
      if (to.startsWith('/#')) return !firstPage().includes(`id="${to.slice(2)}"`);
      return !known.has(to);
    });
}
