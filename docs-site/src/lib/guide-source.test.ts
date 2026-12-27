import { describe, expect, it } from 'vitest';
import {
  guideBodyInText,
  guideLinksInText,
  guidePageId,
  guideSectionPages,
  guideTasks,
  parseGuideFrontmatter,
  remarkGuideHeadings,
} from './guide-source';
import { guidePages } from './pages';

const ids = guidePages().map(({ file }) => guidePageId(file));

const valid = {
  title: 'Connect',
  summary: 'Point your app at the backend.',
  screen: ['connect'],
  keywords: ['address'],
  level: 'basics',
};

describe('parseGuideFrontmatter', () => {
  it('AC-1: maps the summary to the page description and defaults questions', () => {
    expect(parseGuideFrontmatter(valid)).toEqual({
      value: { ...valid, description: valid.summary, questions: [] },
    });
  });

  it('AC-1: keeps questions and ignores fields the app adds later', () => {
    const result = parseGuideFrontmatter({ ...valid, questions: ['How do I connect?'], future: 'x' });
    expect(result).toMatchObject({ value: { questions: ['How do I connect?'] } });
    expect(result).not.toHaveProperty('value.future');
  });

  it('AC-1: rejects a missing summary, an empty screen list and an unknown level', () => {
    const result = parseGuideFrontmatter({ ...valid, summary: ' ', screen: [], level: 'expert' });
    expect(result).toHaveProperty('issues');
    if (!('issues' in result)) return;
    expect(result.issues.map((issue) => issue.path?.[0])).toEqual(['summary', 'screen', 'level']);
  });

  it('AC-1: rejects input that is not an object', () => {
    expect(parseGuideFrontmatter(undefined)).toHaveProperty('issues');
  });
});

describe('guideSectionPages', () => {
  it('W8: lists the overview, then the tasks in the order a person has them, then the reference', () => {
    const titles = guideSectionPages(ids).filter((page) => page.startsWith('---'));
    expect(titles).toEqual([
      '---Start---',
      '---Connect an app---',
      '---Show an error---',
      '---Save a response---',
      '---Inspect calls---',
      '---Send requests---',
      '---Reference---',
    ]);
    expect(guideSectionPages(ids)[0]).toBe('index');
  });

  it('W8: a task without a page of the guide is left out, and a page without a task is still in the list', () => {
    expect(guideSectionPages(['traffic', 'brand-new'])).toEqual(['index', '---Inspect calls---', 'traffic', '---Reference---', 'brand-new']);
  });
});

describe('the guide folder', () => {
  it('W8: every guide page has one task, and every page of a task exists', () => {
    expect(guideTasks.flatMap(({ pages }) => pages).sort()).toEqual([...ids].sort());
  });

  it('AC-3: every guide page lands in the section exactly once', () => {
    const pages = guideSectionPages(ids).filter((page) => page !== 'index' && !page.startsWith('---'));
    expect(pages.sort()).toEqual([...ids].sort());
  });

  it('AC-3: no guide page is named index, which the section overview uses', () => {
    expect(ids).not.toContain('index');
  });
});

describe('remarkGuideHeadings', () => {
  it('AC-4: turns the top-level heading into a section heading and leaves the rest', () => {
    const tree = {
      children: [
        { type: 'heading', depth: 1 },
        { type: 'paragraph' },
        { type: 'heading', depth: 2 },
      ],
    };
    remarkGuideHeadings()(tree);
    expect(tree.children.map((node) => node.depth)).toEqual([2, undefined, 2]);
  });
});

describe('W9: a page says its title once', () => {
  const heading = (depth: number, ...children: { type: string; value?: string; children?: { type: string; value: string }[] }[]) => ({ type: 'heading', depth, children });
  const file = { data: { frontmatter: { title: 'Show an error' } } };

  it('W9: drops a first heading that only repeats the page title, also with code in it', () => {
    const tree = { children: [heading(1, { type: 'text', value: 'Show an ' }, { type: 'emphasis', children: [{ type: 'text', value: 'error' }] }), { type: 'paragraph' }] };
    remarkGuideHeadings()(tree, file);
    expect(tree.children.map(({ type }) => type)).toEqual(['paragraph']);
  });

  it('W9: keeps a first heading that says something else, and a later heading with the same words', () => {
    const tree = { children: [heading(1, { type: 'text', value: 'When your app shows nothing' }), heading(2, { type: 'text', value: 'Show an error' })] };
    remarkGuideHeadings()(tree, file);
    expect(tree.children.map(({ depth }) => depth)).toEqual([2, 2]);
  });

  it('W9: does the same in the text for language models', () => {
    expect(guideBodyInText('Show an error', '# Show an error\n\nChoose it.')).toBe('Choose it.');
    expect(guideBodyInText('Show an error', '# Something else\n\nChoose it.')).toBe('# Something else\n\nChoose it.');
  });
});

describe('guidePageId', () => {
  it('AC-2: strips the folder and the extension', () => {
    expect(guidePageId('guide/connect.md')).toBe('connect');
    expect(guidePageId('home.md')).toBe('home');
  });
});

it('W8-AC-1: a link between guide pages works in the text for language models too', () => {
  expect(guideLinksInText('See [Connect](./connect.md) and [the web](https://example.com/a.md).')).toBe(
    'See [Connect](/docs/guide/connect) and [the web](https://example.com/a.md).',
  );
});
