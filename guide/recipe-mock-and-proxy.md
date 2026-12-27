---
title: Mock a few routes in front of a real API
summary: Point your app at the backend, mock the routes you are working on and let the real API answer the others.
screen: [endpoints]
keywords: [proxy, real api, mock, passthrough, target, endpoints, recipe]
level: advanced
questions: [How do I mock one route and use the real API for the rest?]
---
# Mock a few routes in front of a real API

1. Open the folder of the backend and add a proxy to `backend.json`, for example `"proxy": { "target": "https://api.example.com" }`. Save the file. The backend picks up the change by itself.
2. Choose **Connect** in the header, copy the address for your device and use it in your app.
3. Use your app. A request that has no route here goes on to the real API, with its path, query, headers and body, and your app gets the real response. In **Traffic**, these calls say **Passthrough**.
4. Open **Routes** and choose **New route** (+), then **Fixed response**. Fill in the same **Method** and **Path** as the real route, and the **Status** and **JSON body** that you want. Choose **Add route**.
5. Send the request again. Now your route answers, and every other one still reaches the real API.
6. To try an error or an empty list on that route, use **Active response**. See [Show an error or empty state](./recipe-error-states.md).
7. When the real route is ready, delete yours. To stop the proxy and keep its target, set `"enabled": false`.

The app has no screen for the proxy yet, so you edit `backend.json` for it. For every setting, such as timeouts and certificates, see [Mock some routes, proxy the rest](./settings-proxy.md). To keep the real responses as mocks, see [Record real responses as mocks](./settings-proxy-record.md).
