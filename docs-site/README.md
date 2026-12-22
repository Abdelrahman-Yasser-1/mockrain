# Mockrain docs

The documentation site for Mockrain: the desktop app's guide and the npm package reference. Built with
[Fumadocs](https://fumadocs.dev) on Next.js.

## Layout

- `content/docs/package/**` — the npm package reference (install, CLI, programmatic API, test kit, the backend
  folder), written here as MDX.
- `content/docs/guide/**` — the overview of the app guide. The guide pages themselves are **not** copied: they are
  read in place from the repo's top-level [`guide/`](../guide) folder as a second Fumadocs collection
  (`src/lib/guide-source.ts`), so the app and the site always show the same text. They render under `/docs/guide/*`.
- `src/app/**` — the Next.js app: the landing page, the docs layout, search, `llms.txt` and OpenGraph routes.

## Develop

```sh
yarn workspace mockrain-docs dev        # http://localhost:3000
yarn workspace mockrain-docs typecheck
yarn workspace mockrain-docs lint
yarn workspace mockrain-docs test
yarn workspace mockrain-docs build
```

`postinstall` runs `fumadocs-mdx` to generate the `.source/` collections; run the build or dev once after install so
the types resolve.

## CI and deployment

`.github/workflows/docs-site.yml` typechecks, lints, tests and builds the site whenever `docs-site/**` or `guide/**`
change. The site is not deployed yet.
