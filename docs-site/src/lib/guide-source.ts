/**
 * The app-guide section of the docs site (T17.J8). Its pages are the app's own guide files in `guide/*.md`,
 * read in place, so the app, the site, MCP and llms.txt share one source. This file holds the plain logic
 * (front matter check, section order) so tests can run it without Fumadocs.
 */

/** Where the guide lives, relative to `docs-site/`. */
export const guideDir = '../guide';
/** The section's folder in the page tree, and so its URL: `/docs/guide/<page id>`. */
export const guideSection = 'guide';

export const guideLevels = ['basics', 'testing', 'observe', 'advanced'] as const;
export type GuideLevel = (typeof guideLevels)[number];

export type GuideFrontmatter = {
  title: string;
  /** The guide's `summary`, used as the page description on the site. */
  description: string;
  summary: string;
  screen: string[];
  keywords: string[];
  level: GuideLevel;
  questions: string[];
  /** Guide pages never use the docs site's full-width layout; typed so pages of both collections render alike. */
  full?: undefined;
};

type Issue = { message: string; path?: PropertyKey[] };
type Result = { value: GuideFrontmatter } | { issues: Issue[] };

const isLevel = (value: unknown): value is GuideLevel => guideLevels.some((level) => level === value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isTextList = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);

/**
 * Checks a guide page's front matter and maps `summary` to `description` for Fumadocs.
 * The app's own parser (`app/src/guide/parser.ts`) stays the strict check: it fails on unknown fields and
 * unknown screens. The site only needs the fields it shows, so a new field added there cannot break the build.
 */
export function parseGuideFrontmatter(input: unknown): Result {
  if (typeof input !== 'object' || input === null) return { issues: [{ message: 'Front matter is missing' }] };
  const data = input as Record<string, unknown>;
  const issues: Issue[] = [];
  const need = (key: string, ok: boolean, message: string) => {
    if (!ok) issues.push({ message, path: [key] });
  };
  need('title', isText(data.title), 'title must be a non-empty string');
  need('summary', isText(data.summary), 'summary must be a non-empty string');
  need('screen', isTextList(data.screen) && data.screen.length > 0, 'screen must be a non-empty list');
  need('keywords', isTextList(data.keywords), 'keywords must be a list of strings');
  need('level', isLevel(data.level), `level must be one of ${guideLevels.join(', ')}`);
  need('questions', data.questions === undefined || isTextList(data.questions), 'questions must be a list of strings');
  if (issues.length > 0) return { issues };
  const summary = data.summary as string;
  return {
    value: {
      title: data.title as string,
      description: summary,
      summary,
      screen: data.screen as string[],
      keywords: data.keywords as string[],
      level: data.level as GuideLevel,
      questions: (data.questions as string[] | undefined) ?? [],
    },
  };
}

/** A Standard Schema (what Fumadocs collections accept) around `parseGuideFrontmatter`, without a schema library. */
export const guideFrontmatterSchema = {
  '~standard': {
    version: 1 as const,
    vendor: 'app-guide',
    validate: parseGuideFrontmatter,
  },
} as {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (value: unknown) => Result;
    readonly types?: { readonly input: unknown; readonly output: GuideFrontmatter };
  };
};

/**
 * The pages of the section in the order of the tasks a person has (T17.W8), then the reference.
 * Every page has one place here; a test names the one that is missing.
 */
export const guideTasks: readonly Readonly<{ title: string; pages: readonly string[] }>[] = [
  { title: 'Start', pages: ['install', 'home', 'import-collections', 'troubleshoot-port-in-use'] },
  {
    title: 'Connect an app',
    pages: [
      'connect',
      'quickstart-react-native',
      'quickstart-flutter',
      'quickstart-swift',
      'quickstart-kotlin',
      'quickstart-web-vite',
      'quickstart-web-next',
      'devices',
      'recipe-https-device',
      'recipe-share-with-qa',
      'share-a-backend',
      'troubleshoot-android-emulator',
      'troubleshoot-lan-firewall',
      'troubleshoot-https-trust',
      'troubleshoot-cors',
    ],
  },
  {
    title: 'Show an error',
    pages: ['recipe-error-states', 'reference-request-rules', 'recipe-offline-slow', 'stateful-scenarios', 'scenario-conditions', 'scenario-rotation'],
  },
  {
    title: 'Save a response',
    pages: [
      'endpoints',
      'data',
      'content',
      'recipe-notifications',
      'recipe-person-settings',
      'recipe-profile-photo',
      'response-files',
      'recipe-large-download',
      'recipe-reset-password',
      'recipe-delete-account',
      'settings-proxy',
      'recipe-mock-and-proxy',
      'settings-proxy-record',
      'ai-agents',
      'recipe-ai-agents',
      'export-backend',
    ],
  },
  { title: 'Inspect calls', pages: ['traffic', 'troubleshoot-proxy-errors'] },
  {
    title: 'Send requests',
    pages: ['requests', 'recipe-test-user', 'recipe-chain-requests', 'recipe-collection-ci', 'requests-live'],
  },
  {
    title: 'Reference',
    pages: [
      'settings',
      'reference-settings-network',
      'reference-settings-faults',
      'reference-settings-responses',
      'reference-validation-status',
      'reference-settings-oauth',
      'reference-settings-push',
      'reference-settings-webhooks',
      'reference-settings-tools',
      'reference-local-security',
      'reference-table-actions',
      'reference-response-files',
      'reference-account-actions',
      'reference-account-photo',
      'reference-builtin-routes',
      'reference-dynamic-values',
      'reference-content-locales',
      'reference-cli',
      'reference-cli-test',
      'report-a-problem',
    ],
  },
];

/**
 * The section's page order: the overview, then the pages of each task. A page that has no task yet goes to the end, so
 * the site never hides one. Each id is a file name without `.md`; `---Title---` is a Fumadocs separator.
 */
export function guideSectionPages(ids: readonly string[]): string[] {
  const listed = new Set(guideTasks.flatMap(({ pages }) => pages));
  const rest = ids.filter((id) => !listed.has(id)).sort();
  return [
    'index',
    ...guideTasks.flatMap(({ title, pages }, index) => {
      const here = [...pages.filter((id) => ids.includes(id)), ...(index === guideTasks.length - 1 ? rest : [])];
      return here.length === 0 ? [] : [`---${title}---`, ...here];
    }),
  ];
}

/** The page id of a guide file path such as `connect.md` or `guide/connect.md`. */
export function guidePageId(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  return name.replace(/\.mdx?$/, '');
}

type MarkdownNode = { type: string; depth?: number; url?: string; value?: string; children?: MarkdownNode[] };
/** Fumadocs puts the front matter of the page in the data of its file. */
type GuideFile = { data: Record<string, unknown> };
const titleOf = (file?: GuideFile) => (file?.data.frontmatter as { title?: unknown } | undefined)?.title;

const wordsOf = (node: MarkdownNode): string => node.value ?? (node.children ?? []).map(wordsOf).join('');

/**
 * The guide's `# Heading` sits under the page title on the site, so it becomes a section heading there. A first one
 * that only repeats the title goes, so a page says its title once, as in the app (T17.W9).
 */
export function remarkGuideHeadings() {
  return (tree: { children?: MarkdownNode[] }, file?: GuideFile) => {
    const first = tree.children?.findIndex((node) => node.type === 'heading') ?? -1;
    const heading = tree.children?.[first];
    if (heading?.depth === 1 && wordsOf(heading) === titleOf(file)) tree.children?.splice(first, 1);
    for (const node of tree.children ?? []) {
      if (node.type === 'heading' && node.depth === 1) node.depth = 2;
    }
  };
}

/** The same in the text for language models, which puts the title above the page itself. */
export function guideBodyInText(title: string, text: string): string {
  const [first = '', ...rest] = text.trimStart().split('\n');
  return first.trim() === `# ${title}` ? rest.join('\n').trimStart() : text;
}

/** A guide page links to another as `./connect.md`, which the app reads too. Here that is `/docs/guide/connect`. */
export function remarkGuideLinks() {
  const visit = (node: MarkdownNode) => {
    const id = node.type === 'link' ? /^\.\/([\w-]+)\.md$/.exec(node.url ?? '')?.[1] : undefined;
    if (id !== undefined) node.url = `/docs/${guideSection}/${id}`;
    node.children?.forEach(visit);
  };
  return visit;
}

/** The same links in the text for language models, which is cut from the file and not made from the changed tree. */
export const guideLinksInText = (text: string) => text.replace(/\]\(\.\/([\w-]+)\.md\)/g, `](/docs/${guideSection}/$1)`);
