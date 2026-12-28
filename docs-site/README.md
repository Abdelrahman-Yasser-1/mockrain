# Mockrain docs

The documentation site for Mockrain: the desktop app's guide and the npm package reference. Built with
[Fumadocs](https://fumadocs.dev) on Next.js.

## Layout

- `content/docs/package/**` — the npm package reference (install, CLI, programmatic API, test kit, the backend
  folder), written here as MDX.
- `content/docs/guide/**` — the overview of the app guide. The guide pages themselves are **not** copied: they are
  read in place from the repo's top-level [`guide/`](../guide) folder as a second Fumadocs collection
  (`src/lib/guide-source.ts`), so the app and the site always show the same text. They render under `/docs/guide/*`.
  Their order is the list of tasks in `guideTasks`: start, connect an app, show an error, save a response, inspect
  calls, send requests, then the reference. A test names a page that is not in it.
- `src/app/(home)/page.tsx` — the first page. Its pictures are those of What's new (`app/src/assets/whats-new`), so they
  change with the app.
- `src/lib/answers.ts` — the answers that a reader can choose on the first page. A test asks the engine for each one.
- `src/lib/first-steps.ts` — the three commands and the answer on the first page. The docs open with the same ones, and
  `first-steps.test.ts` runs them with the engine of this repository.
- `public/guide-shots/**` — the light and dark pictures of the guide's recipes, taken from the app. How to take them
  again is in [`app/src/guide/README.md`](../app/src/guide/README.md).
- `src/app/**` — the Next.js app: the landing page, the docs layout, search, `llms.txt` and OpenGraph routes.

## Develop

```sh
yarn workspace mockrain-docs dev        # http://localhost:3000
yarn workspace mockrain-docs typecheck
yarn workspace mockrain-docs lint
yarn workspace mockrain-docs test
yarn workspace mockrain-docs build
```

In a page, bold is only for a name on the screen of the app. `app/src/guide/names.test.ts` checks each one against the
app, and `src/lib/links.test.ts` checks that each link opens a page.

`postinstall` runs `fumadocs-mdx` to generate the `.source/` collections; run the build or dev once after install so
the types resolve.

## CI and deployment

`.github/workflows/docs-site.yml` typechecks, lints, tests and builds the site whenever `docs-site/**` or `guide/**`
change.

The site is at <https://mockrain-docs.vercel.app>. The Vercel project `mockrain-docs` follows this repository: every
merge to `main` updates the site after a few minutes. Branches get no preview, which saves the limits of the free plan.

- Root directory: `docs-site`, with the source files outside of it included, because the guide is in `guide/`.
- Install command: `yarn install --immutable`. Build command: `yarn build`. Node 24.
- `ENABLE_EXPERIMENTAL_COREPACK=1`, so Vercel uses the Yarn version of `package.json`.

To change the address, add the domain to the Vercel project and deploy again. The site takes its address from there
(`src/lib/site-url.ts`). Set `NEXT_PUBLIC_SITE_URL` only when it runs somewhere else.
