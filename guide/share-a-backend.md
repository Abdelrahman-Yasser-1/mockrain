---
title: Share a backend
summary: Give someone outside your network a link to the API of a running backend.
screen: [connect]
keywords: [share, link, tunnel, public, cloudflare, key, expiry, read-only, qa]
level: advanced
questions: [How do I share my backend with QA?]
---
# Share a backend with a link

A share link lets a tester, a designer or a phone on mobile data reach a backend on this computer. It uses a Cloudflare quick tunnel, so install `cloudflared` first (`brew install cloudflared` on a Mac). You need no Cloudflare account.

1. Start the backend and open **Share** from **More**.
2. Choose **Share a link…** beside the backend.
3. Under **Who can open it**, keep **Anyone with the link**. The link then carries a key. **Anyone** makes a link without a key, for data that everyone may see.
4. Pick how long it lives under **Stop the link after**. Tick **Read only** if the tester must not change anything.
5. Choose **Share**, then **Copy link**, and send it.

A browser keeps the key after the first visit. An app can send it in the `x-mockrain-share-key` header.

**Share through a team server…** makes a link for people with an account there, who open it with their own team token. It needs no `cloudflared`.

The link reaches your routes and the API documentation, never the admin API or the AI agent connection. In **Traffic**, the source of these calls is **Share link**. Event streams do not go through quick tunnels.

An open link shows in the row of the backend in the **Workspace**. **Stop sharing** ends it at once, and so does stopping the backend.

For other ways to give someone your backend, see [Share my backend with QA](./recipe-share-with-qa.md).
