---
title: Faults, CORS and sessions
summary: Add rate limits, random failures, dropped connections and offline mode, and find CORS and the session mode.
screen: [simulate, settings]
keywords: [simulate, faults, rate limit, "429", failure rate, dropped, offline, cors, session, cookie, csrf]
level: advanced
questions: [How do I make random requests fail?]
---
# Faults, CORS and sessions

Faults make the backend misbehave on purpose. They are in Simulate, and a change works at once. Random choices repeat for the same call number.

- **Server errors** answers that share of calls with the status beside it, 400 to 599 (500 by default).
- **Dropped connections** breaks that share of connections in the middle of the answer.
- **Rate limit** answers 429 with a `Retry-After` header when there are more calls than you allow. It counts for each client address, each signed-in user, or everybody together.
- **Offline**, under Network, closes each connection at once.

A line under Faults counts the calls that were rate limited, failed, dropped or refused since the backend started. A route can have its own faults, in its Settings. Each one it has replaces the backend's. In test mode, a call gets faults only when it sends `x-mockrain-test-faults: 1`.

**CORS** is in Settings, under Server and HTTPS. See the CORS errors from a web app page.

**Session mode** is in Settings, under Sign-in and OAuth: Bearer tokens (default), HttpOnly session cookie, or Both. Choose Save. Cookie sessions use SameSite=Lax. A browser page must send the CSRF token from the sign-in in the `x-mockrain-csrf` header, or come from an allowed origin.
