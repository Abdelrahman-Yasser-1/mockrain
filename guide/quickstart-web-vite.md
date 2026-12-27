---
title: Quick start for Vite
summary: Point a Vite web app at your backend and allow its dev server in CORS.
screen: [connect]
keywords: [vite, web, react, env, cors, localhost, snippet, quick start]
level: basics
questions: [How do I call my backend from a Vite app?, How do I fix a CORS error in Vite?]
---
# Connect a Vite app

1. Start the backend and choose **Connect** in the header.
2. On **Your app**, set **Framework** to **Web (Vite)**. **Runs on** stays at **This computer**.
3. Copy the line under `.env.local` into that file of your project. It sets `VITE_API_URL`.
4. Copy the code under **Usage**. It is a `fetch` to one route of your backend.
5. Look at the line under the code. It says whether CORS allows `http://localhost:5173`, the address of your dev server. If not, choose **Allow http://localhost:5173**.
6. Restart the dev server, because Vite reads `.env.local` when it starts.
7. Load the page and open **Traffic**. Your request is at the top, with its status.

If it does not work:

- Vite gives your code only the variables that start with `VITE_`.
- A dev server on another port is another origin. Open **Settings > Server and HTTPS**, turn on **CORS**, and choose **Add origin** under **Allowed origins**. Then choose **Save**. See [CORS errors from a web app](./troubleshoot-cors.md).
- With HTTPS, the line under the code also says whether the browsers on this computer trust the local certificate. If they do not, see [Trust HTTPS on a device](./troubleshoot-https-trust.md).
