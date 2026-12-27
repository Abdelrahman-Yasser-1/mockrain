---
title: CORS errors from a web app
summary: Let a web app on another origin call the backend by turning on CORS headers.
screen: [connect, settings]
keywords: [cors, origin, browser, web, preflight, blocked, credentials, vite, next]
level: basics
questions: [How do I fix a CORS error?]
---
# When the browser blocks your web app

A web app on `http://localhost:5173` has another origin than the backend. The browser lets it read an answer only when the answer has CORS headers. Without them, the browser blocks the call and shows a CORS error in its console. Native apps, curl and **Requests** do not need them.

The quickest way:

1. Choose **Connect** in the header. On **Your app**, set **Framework** to **Web (Vite)** or **Web (Next.js)**.
2. The line under the code says whether CORS allows your dev server. If not, choose **Allow …** beside it.
3. Load the page again.

For another origin:

1. Open **Settings > Server and HTTPS** and turn on **CORS**.
2. Under **Allowed origins**, tick **Every origin**, or choose **Add origin** for each one, such as `http://localhost:5173`. An origin has no path. End it in `:*` for any port.
3. Turn on **Cookies** only if the page sends cookies. It needs a list of origins.
4. Choose **Save**. It counts from the next request.
5. Type the origin under **Check an origin** and choose **Check**.

**Preflight cache** is how long the browser may keep the answer to a preflight. The `x-mockrain-*` headers are allowed in one. A preflight that is blocked gets 403, and its text names `cors`.

New backends allow every port of `http://localhost` and `http://127.0.0.1`, apart from the ones from the Mobile app preset. When the proxy sends a request on, the CORS headers still come from this backend.
