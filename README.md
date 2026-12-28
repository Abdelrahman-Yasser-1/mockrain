# Mockrain

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/familiar/wordmark-dark.svg">
  <img src="docs/brand/familiar/wordmark-light.svg" alt="Mockrain" width="180">
</picture>

Mockrain gives a mobile or web app a fake backend in seconds. It runs on your computer, so it works offline and
nothing leaves your machine.

- **Routes with saved responses:** each route keeps named responses (success, not found, rate limited, server error,
  or your own). Pick the one your app gets, test a draft first, or let the app pick one per request.
- **Request client:** collections, environments, history, scripts and tests, GraphQL, WebSocket and SSE.
- **Traffic:** every request your app sends, with spec violations and replay.
- **Data:** tables with ready CRUD routes, users and tokens.
- **Content:** entries in several languages, and media.
- **Connect a device:** addresses for simulators, emulators and phones, QR pairing and certificate trust.
- **Import and export:** OpenAPI, Postman, Mockoon, Insomnia, Bruno, HAR and cURL.

## Get it

Mockrain is in beta. Things can still change before 1.0.0.

- **Desktop app** for macOS, Windows and Linux: the [releases](https://github.com/Abdelrahman-Yasser-1/mockrain/releases).
  The files are not signed, so read [Install the app](guide/install.md) first.
- **Homebrew**, on a Mac: `brew install --cask abdelrahman-yasser-1/tap/mockrain`
- **In a terminal**, with Node 24.3 or newer: `npx mockrain`

The documentation is at <https://mockrain-docs.vercel.app>.

## Repository

| Path | What |
| --- | --- |
| `engine/` | The engine and CLI: serves a backend folder as a real API, with the admin API the app uses |
| `app/` | The desktop app (Tauri 2, React 19) and the web dashboard |
| `guide/` | The in-app guide, as Markdown |
| `docker/` | The team server image and its Compose files |
| `scripts/` | Branding, boundary and admin API checks |
| `docs-site/` | The documentation site for the app and the package |
| `docs/` | The spec, reviews and decisions |

## Develop

Node 24.3 or later and Yarn 4 (through Corepack). The desktop app also needs Rust and the Tauri prerequisites.

```sh
corepack enable
yarn install
yarn check        # branding, boundary and admin API checks
yarn lint
yarn typecheck
yarn test
yarn workspace mockrain-app tauri dev   # the desktop app
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for commits and pull requests.

## License

[MIT](LICENSE)
