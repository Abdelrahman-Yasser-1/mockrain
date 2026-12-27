---
title: Run my collection in CI
summary: Run a folder of saved requests in the app, then run the same thing from the command line in CI.
screen: [requests]
keywords: [ci, runner, run, cli, junit, collection, saved requests, tests, recipe]
level: testing
questions: [How do I run my collection in CI?, How do I run saved requests from the command line?]
---
# Run my collection in CI

1. In **Requests**, save your requests in one folder. Add checks in **Tests** where it matters. Without checks, a request passes when its status is below 400.
2. Right-click the folder in the list and choose **Run**. The report has each request with its status, checks and time. **Re-run failed** sends only the ones that failed.
3. Choose **Copy CLI command**. You get something like `mockrain run ./shop Shop --junit report.xml`, with `--env` when you used another environment than Local.
4. Commit the folder of the backend. Your requests are in `requests/` and your environments in `environments/`. Secret values stay in `.data` and are not committed, so give them in CI with `--var name=value`.
5. In CI, start the backend first, for example with `mockrain serve ./shop --test-mode`, which turns delays off. The command comes from the `mockrain` package. Install it, or use `npx`.
6. Run the command that you copied. It exits with 1 when a request fails or when nothing ran, so the job fails too.

`--junit` writes a report that your CI can show, and `--json` prints the full result. **Export JSON** and **Export JUnit** save the same files from the app. Add `--base-url` to call another address.

For all options, see [Command line for tests](./reference-cli-test.md).
