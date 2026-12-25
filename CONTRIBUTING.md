# Contributing

## Commits

- Conventional Commits with a required scope: `type(scope): subject`, at most 100 characters. The scopes are in
  [`commitlint.config.mjs`](commitlint.config.mjs).
- Keep commits small, and each one green. Dependency changes go in their own `deps` commits.
- AI-assisted commits carry an `AI-Assisted: <tool>` trailer.

## Pull requests

- One pull request per task, from an up-to-date `main`.
- Every check must pass: the CI workflow (checks, lint, types, tests, commit messages, secret scan), the macOS app
  build when the Rust shell, the engine's packing or a dependency changes, and the screenshots and the design check
  for UI changes. `main` builds the macOS app after every merge.
- UI changes are checked at 1280 and 800 px, in light and dark.
- Merge with a rebase merge. Never force-push a shared branch.

## Dependencies

Pins are exact. A dependency change needs a reason in the pull request, and the `yarn.lock` that CI makes (the
`yarn-lock` artifact or the log of the "Lockfile is current" job) when you can't run `yarn install` yourself.
