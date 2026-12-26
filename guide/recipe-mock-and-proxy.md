---
title: Mock a few routes in front of a real API
summary: Point your app at the backend, mock the routes you are working on and let the real API answer the others.
screen: [endpoints]
keywords: [proxy, real api, mock, passthrough, target, endpoints, recipe]
level: advanced
questions: [How do I mock one route and use the real API for the rest?]
---
# Mock a few routes in front of a real API

1. Open the backend's folder and add a proxy to `backend.json`, for example `"proxy": { "target": "https://api.example.com" }`. Save the file. The running backend picks up the change by itself.
2. Point your app at the backend. Open Connect in the header and copy the address for the device your app runs on.
3. Use your app. Every request that has no route here goes on to the real API, with its path, query, headers and body, and the real response comes back. Traffic lists these requests too.
4. Open Routes and choose New route (+). Pick Fixed response, use the same Method and Path as the real route, and write the Status and JSON body you want. Choose Add route.
5. Send the request again. Now your route responds, and every other one still reaches the real API.
6. To try errors or an empty list on that route, use Active response. See the Show an error or empty state page.
7. When the real route is ready, delete your route, or set `"enabled": false` on the proxy to stop proxying and keep the target.

The app has no screen for the proxy yet, so you edit `backend.json` for it. The Mock some routes, proxy the rest page lists every proxy setting, such as timeouts and self-signed certificates.
