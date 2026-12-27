---
title: Mock some routes, proxy the rest
summary: Send requests that no route answers on to your real API.
screen: [settings]
keywords: [proxy, forward, real api, passthrough, unmatched, target]
level: advanced
questions: [How do I mock some routes and proxy the rest?]
---
# Mock some routes and proxy the rest

When only part of your API is mocked, the proxy sends everything else on to the real API. So you can mock one screen at a time.

1. Add `"proxy": { "target": "https://api.example.com" }` to `backend.json` and save the file. On a team server this needs the admin role.
2. Call a path that has no route here. The real API answers.
3. Open **Traffic**. The call says **Passthrough**.

A request goes to the target with its whole path and query, so `/api/v1/orders?page=2` becomes `https://api.example.com/api/v1/orders?page=2`. That counts for a path without a route, and for a method that a mocked path does not have. Your own routes answer as before.

The request keeps its body and headers, with `Authorization` and cookies, but without the `x-mockrain-*` headers. The response comes back with the real status, headers and body. The CORS headers come from this backend. A redirect to the target becomes a path on this backend, so your app stays on the proxy.

More settings of `proxy`:

- `"enabled": false` turns it off and keeps the target.
- `timeoutMs` is how long to wait before your app gets a 504. It is 30 seconds if you leave it out.
- `"acceptAnyCertificate": true` is for a server on your own network with a self-signed certificate. A team server ignores it, and calls only public `https:` addresses.

If a call fails, see [Proxy errors](./troubleshoot-proxy-errors.md). To keep the real responses, see [Record real responses as mocks](./settings-proxy-record.md).
