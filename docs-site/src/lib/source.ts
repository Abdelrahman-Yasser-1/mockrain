import { docs, appGuide } from 'collections/server';
import { loader, type MetaData, type StaticSource } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { docsContentRoute, docsImageRoute, docsRoute, gitConfig } from './shared';
import { guideBodyInText, guideLinksInText, guidePageId, guideSection, guideSectionPages } from './guide-source';

type GuideFiles = ReturnType<typeof appGuide.toFumadocsSource>['files'];
type GuidePageData = Extract<GuideFiles[number], { type: 'page' }>['data'];

/** The guide pages under `guide/`, plus a generated `meta.json` that puts them in the order of a person's tasks. */
function guideSource(): StaticSource<{ pageData: GuidePageData; metaData: MetaData }> {
  const pages = appGuide
    .toFumadocsSource({ baseDir: guideSection })
    .files.filter((file): file is Extract<typeof file, { type: 'page' }> => file.type === 'page');
  const meta = {
    type: 'meta' as const,
    path: `${guideSection}/meta.json`,
    data: {
      title: 'App guide',
      description: 'Local backends, mocks and a request runner for any app. The same pages as Help in the app.',
      pages: guideSectionPages(pages.map((file) => guidePageId(file.path))),
    },
  };
  return { files: [...pages, meta] };
}

export const source = loader(
  {
    docs: docs.toFumadocsSource(),
    guide: guideSource(),
  },
  {
    baseUrl: docsRoute,
    plugins: [lucideIconsPlugin()],
  },
);

type DocsPage = (typeof source)['$inferPage'];

export function getPageImage(page: DocsPage) {
  const segments = [...page.slugs, 'image.png'];

  return {
    segments,
    url: `${docsImageRoute}/${segments.join('/')}`,
  };
}

export function getPageMarkdownUrl(page: DocsPage) {
  const segments = [...page.slugs, 'content.md'];

  return {
    segments,
    url: `${docsContentRoute}/${segments.join('/')}`,
  };
}

/** The page's source file on GitHub: guide pages live in `guide/`, package pages in `docs-site/content`. */
export function getPageGithubUrl(page: DocsPage) {
  const file =
    page.type === 'guide'
      ? `guide/${guidePageId(page.path)}.md`
      : `docs-site/content/docs/${page.path}`;
  return `https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/${file}`;
}

export async function getLLMText(page: DocsPage) {
  const text = await page.data.getText('processed');
  const processed = page.type === 'guide' ? guideLinksInText(guideBodyInText(page.data.title, text)) : text;

  return `# ${page.data.title} (${page.url})

${processed}`;
}
