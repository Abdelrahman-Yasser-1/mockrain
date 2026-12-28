# Mockrain

A fake backend on your computer, for any app or framework. Make routes with saved responses, switch one to an error, and
your app gets it on its next call. It works offline, and nothing leaves your computer.

**This is a beta.** Things can still change before 1.0.0.

- [Documentation](https://mockrain-docs.vercel.app/docs)
- [Desktop app for macOS, Windows and Linux](https://github.com/Abdelrahman-Yasser-1/mockrain/releases)
- [Changelog](https://github.com/Abdelrahman-Yasser-1/mockrain/blob/main/CHANGELOG.md)

## Start

You need Node 24.3 or newer.

```sh
npx mockrain create shop --preset products
npx mockrain serve shop --port 4010
```

In a second terminal:

```sh
curl http://localhost:4010/products/1
```

```json
{"id":1,"title":"Essence Mascara","description":"A popular mascara.","price":9.99,"category":"beauty","stock":99}
```

To work in a browser, run `npx mockrain`. It opens a dashboard for all your backends, on your computer only.

## What it does

- **Routes with saved responses:** success, not found, rate limited, server error, or your own.
- **Real data:** tables in SQLite with ready routes to list, add, change and delete, and users who can sign in.
- **Bad networks:** slow answers, calls that fail, and offline.
- **Files:** answer with an image, a PDF, a Word document or a table that Mockrain makes.
- **Import and export:** OpenAPI, Postman, Insomnia, Bruno, Mockoon, HAR and cURL.
- **AI agents:** `mockrain mcp` lets an agent read and change a backend, as far as you allow.

## In your tests

`mockrain/test` starts a backend inside Jest or Vitest, on a free port and with a clean copy of the data:

```ts
import { setupMockrainBackend } from 'mockrain/test';

const backend = setupMockrainBackend({ source: './shop' });

test('lists products', async () => {
  const response = await fetch(`${backend.url}/products`);
  expect(response.status).toBe(200);
});
```

With Vitest, start and stop it yourself: see [Test kit](https://mockrain-docs.vercel.app/docs/package/test-kit).

## Help

Report a fault or ask for a feature in the [issues](https://github.com/Abdelrahman-Yasser-1/mockrain/issues).

MIT licence.
