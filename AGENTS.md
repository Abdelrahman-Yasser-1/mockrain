# AGENTS.md: Mockrain

Guide for every contributor, human or AI agent, working on this repository.

## Start here
1. Read [`docs/specs/backend-app-v2/spec.md`](docs/specs/backend-app-v2/spec.md). Its task IDs (T17.*) name the work.
2. If anything is unspecified or ambiguous, stop and ask. Never invent.

## Commands
| Command | Purpose |
| --- | --- |
| `yarn install` | Install every workspace |
| `yarn check` | Branding, boundary and admin API checks |
| `yarn lint` / `yarn typecheck` / `yarn test` | The engine, the app and the docs site |
| `yarn brand:apply` | Regenerate branding after editing `brand.json` |
| `yarn workspace mockrain-app tauri dev` | Run the desktop app |
| `yarn workspace mockrain-docs dev` | Run the docs site |

## Golden rules
1. Check library APIs for the pinned version. Never from memory.
2. No new, removed or upgraded dependencies unless the task says so. Pins are exact.
3. Small Conventional Commits, each one green, with a scope from `commitlint.config.mjs`.
4. No `any`, no `@ts-ignore`, no unexplained `eslint-disable`, no `console`.
5. Tests in the same commit or the next one. Test names for spec'd features start with `AC-n:`.
6. Document each task as you finish it: the guide page, the spec checkbox and the changelog ship in the same PR.
7. Wire identifiers (`legacy` in `brand.json`) change only with the migration that T17.K0 describes.

## Pull requests
- One PR per task, merged with a rebase merge once every check passes.
- UI PRs get the screenshots and design-check comments from CI.
