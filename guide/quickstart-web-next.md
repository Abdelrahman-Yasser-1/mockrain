---
title: Quick start for Next.js
summary: Point a Next.js app at your backend from the browser and from the server.
screen: [connect]
keywords: [next, nextjs, web, react, env, cors, server, snippet, quick start]
level: basics
questions: [How do I call my backend from Next.js?]
---
# Connect a Next.js app

1. Start the backend and choose **Connect** in the header.
2. On **Your app**, set **Framework** to **Web (Next.js)**. **Runs on** stays at **This computer**.
3. Copy the line under `.env.local` into that file of your project. It sets `NEXT_PUBLIC_API_URL`.
4. Copy the code under **Usage**. It is a `fetch` to one route of your backend.
5. Restart `next dev`, because it reads `.env.local` when it starts.
6. Load the page and open **Traffic**. Each request of your app is there, from the browser or the server.

Where the code runs matters:

- In the browser (client components), the page is on `http://localhost:3000`, so the backend must allow that origin. The line under the code says whether CORS allows it. If not, choose **Allow http://localhost:3000**.
- On the server (server components, route handlers), the request comes from Node, so CORS does not apply. With HTTPS, Node does not trust the local certificate by itself. Set **Framework** to **Node** to see **Run with the local CA**, and start `next dev` with the same `NODE_EXTRA_CA_CERTS`.

The `NEXT_PUBLIC_` prefix puts the value in the code that the browser gets. That is fine for a local address, but keep secrets out of it.

If the browser still blocks the call, see [CORS errors from a web app](./troubleshoot-cors.md).
