import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { appNames } from '../test/appNames';
import { BAR, HELP, MORE } from '../yard/places';

/**
 * The guide and the docs site against the app (T17.W8). In both, bold means one thing: a name that is on the screen of
 * the app, written as it is there. `**Settings > Responses**` is a way to go, one name after the other, and `…` stands
 * for a value. A name of another program is in quotes, a key of the keyboard is plain, and what is typed is code.
 */
const KEYS = new Set(['Enter', 'Escape', 'Esc', 'Tab', 'Space', 'Shift', 'Command', 'Control', 'Ctrl', 'F1', 'Shift+F10', 'Ctrl+C', 'URL', 'GitHub']);
const PLACES: string[] = [...[...BAR, ...MORE, HELP].map(({ label }) => label), 'Connect'];

/** A page without what holds no names: the front matter, code and quotes. A line keeps its number. */
const prose = (page: string) =>
  page.replace(/^---\n[\s\S]*?\n---/, (head) => head.replace(/[^\n]/g, '')).replace(/```[\s\S]*?```/g, (code) => code.replace(/[^\n]/g, '')).replace(/`[^`\n]*`/g, '`').replace(/"[^"\n]*"/g, '"');

function problemsOf(page: string, names: Pick<ReturnType<typeof appNames>, 'has'>): string[] {
  const text = prose(page);
  const problems = [...text.matchAll(/\*\*([^*]+)\*\*/g)]
    .flatMap(([, bold = '']) => bold.split(' > '))
    .filter((name) => !names.has(name))
    .map((name) => `"${name}" is not in the app`);
  // One word that links to the guide is the name of a place: `[Routes](/docs/guide/endpoints)`.
  for (const [, name = ''] of text.matchAll(/\[([A-Z][\w-]*)\]\([^)]*(?:\/guide\/|\.\/)[^)]*\)/g)) if (!names.has(name)) problems.push(`"${name}" is not in the app`);
  const unmarked = text.replace(/\*\*[^*]+\*\*/g, '*').replace(/\[[^\]]*\]\([^)]*\)/g, '[').replace(/^(#+|\|).*$/gm, '');
  for (const [, name = ''] of unmarked.matchAll(/\b(?:choose|press|open|pick|select|click|tick|under|turn (?:on|off)|go to)\s+(?:the\s+)?([A-Z][\w+-]*)/gi)) {
    if (/^[A-Z]/.test(name) && !KEYS.has(name)) problems.push(`"${name}" is not bold`);
  }
  for (const [, name = ''] of unmarked.matchAll(/\b([A-Z][\w-]*) (?:tab|section|screen|menu|button|page|panel)\b/g)) if (!KEYS.has(name) && !['The', 'This', 'That', 'Each', 'Every', 'A', 'An', 'Your', 'One'].includes(name)) problems.push(`"${name}" is not bold`);
  for (const place of PLACES) if (new RegExp(`[\\p{L},] ${place}\\b`, 'u').test(unmarked)) problems.push(`"${place}" is not bold`);
  return [...new Set(problems)];
}

const root = join(import.meta.dirname, '../../..');
const pagesIn = (folder: string, kind: string) =>
  readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith(kind)).sort().map((file) => [`${folder}/${file}`.replaceAll('\\', '/'), readFileSync(join(root, folder, file), 'utf8')] as const);

const guide = pagesIn('guide', '.md');

/** A link of the guide goes to another page of it, in the app and on the site. The app has no browser to send people to. */
function deadLinks(page: string, ids: ReadonlySet<string>): string[] {
  const text = page.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '`');
  return [...text.matchAll(/\[[^\]]*\]\(([^)]*)\)/g)].flatMap(([, to = '']) => {
    const id = /^\.\/([\w-]+)\.md$/.exec(to)?.[1];
    return id !== undefined && ids.has(id) ? [] : [`${to} is not a page of the guide`];
  });
}

describe('W8-AC-1: every place and button that a page names is in the app', () => {
  it.each([...guide, ...pagesIn('docs-site/content', '.mdx')])('%s', (_file, page) => {
    expect(problemsOf(page, appNames())).toEqual([]);
  });

  it('fails for a button that does not exist, and for a place that is gone', () => {
    expect(problemsOf('Choose **Launch rocket**, then **Settings > Server**.', appNames())).toEqual(['"Launch rocket" is not in the app', '"Server" is not in the app']);
    expect(problemsOf('Open **Endpoints**.', appNames())).toEqual(['"Endpoints" is not in the app']);
  });

  it('fails for a name that is not marked, so none goes unchecked', () => {
    expect(problemsOf('Open Endpoints and choose Launch.', appNames())).toEqual(['"Endpoints" is not bold', '"Launch" is not bold']);
    expect(problemsOf('The app has the [Endpoints](/docs/guide/endpoints) and [Data](/docs/guide/data) screens.', appNames())).toEqual(['"Endpoints" is not in the app']);
    expect(problemsOf('Look at the call in Traffic.', appNames())).toEqual(['"Traffic" is not bold']);
  });

  it('leaves code, names of other programs and keys alone', () => {
    expect(problemsOf('Press Enter. Tap "Install Profile" and run `Open Sesame`.\n```\n**No name**\n```', appNames())).toEqual([]);
  });
});

describe('W8-AC-1: every link of the guide opens a page', () => {
  const ids = new Set(guide.map(([file]) => file.slice('guide/'.length, -'.md'.length)));

  it.each(guide)('%s', (_file, page) => {
    expect(deadLinks(page, ids)).toEqual([]);
  });

  it('fails for a link without a target, and for one that works only on the site', () => {
    expect(deadLinks('See [Gone](./gone.md).', ids)).toEqual(['./gone.md is not a page of the guide']);
    expect(deadLinks('See [Connect](/docs/guide/connect) and [Connect](./connect.md#phone).', ids)).toHaveLength(2);
    expect(deadLinks('See [Connect](./connect.md).', ids)).toEqual([]);
  });
});
