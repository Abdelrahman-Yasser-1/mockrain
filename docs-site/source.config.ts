import { applyMdxPreset, defineConfig, defineDocs } from 'fumadocs-mdx/config';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { guideDir, guideFrontmatterSchema, remarkGuideHeadings, remarkGuideLinks } from './src/lib/guide-source';

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema,
    postprocess: {
      // Powers llms.txt, llms-full.txt and the per-page markdown routes.
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema,
  },
});

// The app-guide section (T17.J8): the app's guide pages, read in place from guide/.
export const appGuide = defineDocs({
  dir: guideDir,
  docs: {
    schema: guideFrontmatterSchema,
    files: ['*.md'],
    postprocess: {
      includeProcessedMarkdown: true,
    },
    mdxOptions: applyMdxPreset({
      remarkPlugins: (plugins) => [remarkGuideHeadings, remarkGuideLinks, ...plugins],
    }),
  },
  meta: {
    schema: metaSchema,
  },
});

export default defineConfig();
