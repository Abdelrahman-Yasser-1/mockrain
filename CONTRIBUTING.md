# Contributing

## Commits

- Conventional Commits with a required scope: `type(scope): subject`, at most 100 characters. The scopes are in
  [`commitlint.config.mjs`](commitlint.config.mjs).
- Keep commits small, and each one green. Dependency changes go in their own `deps` commits.
- AI-assisted commits carry an `AI-Assisted: <tool>` trailer.

## Pull requests

- One pull request per task, from an up-to-date `main`.
- Every check must pass: the CI workflow (checks, lint, types, tests, commit messages, secret scan), the npm package
  check when something the package carries changes, the macOS app build when the Rust shell, the engine's packing or a
  dependency changes, and the screenshots and the design check for UI changes. `main` builds the macOS app after every
  merge.
- UI changes are checked at 1280 and 800 px, in light and dark.
- Merge with a rebase merge. Never force-push a shared branch.

## Dependencies

Pins are exact. A dependency change needs a reason in the pull request, and the `yarn.lock` that CI makes (the
`yarn-lock` artifact or the log of the "Lockfile is current" job) when you can't run `yarn install` yourself.

## The npm package

`yarn workspace mockrain check:package` packs the last commit, checks what the package holds and how large it is, then
installs it in empty folders and uses it there. CI runs it when the engine, the app, the guide or the lockfile changes.
It never publishes. Its rules and size limits are in `engine/scripts/package-rules.ts`.

Only the owner publishes:

1. Set `version` in `engine/package.json` and the version in the changelog, in a pull request of their own.
2. On the merged commit, run `yarn workspace mockrain check:package --out ../mockrain.tgz`. It writes the file that it
   checked, next to the repository's folder.
3. Run `npm login`, then `npm publish ../mockrain.tgz`, and tag the commit.

Never run `npm publish` or `npm pack` inside `engine/`. npm does not use `publishConfig.exports`, so that package would
point at source files that are not in it. Yarn does use it, which is why the check packs with Yarn.
