---
title: Faults, CORS and sessions
summary: Add rate limits, random failures, dropped connections and offline mode, and find CORS and the session mode.
screen: [simulate, settings]
keywords: [simulate, faults, rate limit, "429", failure rate, dropped, offline, cors, session, cookie, csrf]
level: advanced
questions: [How do I make random requests fail?]
---
# Faults, CORS and sessions

## Faults

Faults make the backend misbehave on purpose. Random choices repeat for the same call number.

1. Open **Simulate** in the bar, then **Faults**.
2. Type a number and press Enter. It works at once.

- **Server errors** answers that share of calls with the status beside it, 400 to 599 (500 if you leave it).
- **Dropped connections** breaks that share of connections in the middle of the answer.
- **Rate limit** answers 429 with a `Retry-After` header when there are more calls than you allow. It counts for each client address, each signed-in user, or everybody together.
- **Offline**, under **Network**, closes each connection at once.

A line under **Faults** counts the calls that were rate limited, failed, dropped or refused since the backend started. A route can have its own faults, in its **Settings** view. Each one it has counts in place of the one of the backend. In test mode, a call gets faults only when it sends `x-mockrain-test-faults: 1`.

## CORS

**CORS** is in **Settings > Server and HTTPS**. See [CORS errors from a web app](./troubleshoot-cors.md).

## Sessions

1. Open **Settings > Sign-in and OAuth**.
2. Set **Session mode** to **Bearer tokens (default)**, **HttpOnly session cookie** or **Both**.
3. Choose **Save**.

Session cookies use `SameSite=Lax`. A page in a browser must send the CSRF token from the sign-in in the `x-mockrain-csrf` header, or come from an allowed origin.
