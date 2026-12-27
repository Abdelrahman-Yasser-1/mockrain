---
title: Record real responses as mocks
summary: Turn what the proxy sent back into routes and responses.
screen: [settings]
keywords: [proxy, record, recording, capture, real api, scenarios]
level: advanced
questions: [How do I turn real responses into mocks?]
---
# Record real responses as mocks

The proxy can keep the responses of your real API, so you can turn them into mocks and do not have to write them.

1. Set up the proxy. See [Mock some routes, proxy the rest](./settings-proxy.md).
2. Add `"record": true` to `proxy` in `backend.json` and save the file.
3. Use your app. The backend keeps the newest response for each method, path and status, in memory.
4. The app has no screen for the recordings yet. Send `GET /__admin/proxy/recordings` with the admin token to list them.
5. Send `POST /__admin/proxy/recordings/apply` with `{}` to turn all of them into mocks.
6. Open **Routes**. The new routes are in the tree.

Each new path becomes a route that sends its usual success response. Its other statuses, such as a 500 that happened, become responses that you can choose in **Active response**. A path that already has a **Fixed response** route gets the recordings as more responses. A response that is not JSON is listed, but it can't become a mock.

`DELETE /__admin/proxy/recordings` clears the list. A restart of the backend clears it too.

Recordings never keep headers that can carry a password, such as `Authorization`, cookies or a name like token or key. Values under such names in the body become `[REDACTED]`. Look at the body for anything else that you do not want to save.
