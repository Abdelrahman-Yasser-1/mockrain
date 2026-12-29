---
title: Traffic and History
summary: See every call that reached the backend, why it got its response, and what you sent yourself.
screen: [traffic]
keywords: [log, request, status, response, error, openapi, spec, invalid, har, passthrough, inbox, send again, replay, history, clear, save as response, scenario]
level: observe
questions: [How do I see what my app called?, How do I send a call again?]
---
# See what reached the backend

1. Open **Traffic** for calls, newest first.
2. Find a call: type in the filter, pick a **Status** or **Served by**, or choose a minute on the last-hour chart.
3. Open a call for problems, actions, request and response.
4. Choose an action.

- **Open route** goes to the route.
- **Send again** sends the call once more and opens its new row. Passwords and tokens are hidden in the log, so it leaves them out.
- **Save as response** keeps the response on the route.
- **Copy as cURL** and **Open in Requests** take the call elsewhere.

**Source** shows **Your app**, **Requests**, **Route**, **Draft test** or **Share link**. GraphQL schema reads by the dashboard show Mockrain. Your own schema queries show **Your app**. **Response** names the answer. **Passthrough** means the real API answered. **No route** means nothing matched.

**Pause** holds the list. **Export HAR** saves the calls that show. **Clear traffic** empties the list, with **Undo**.

Use arrows to move, Enter to inspect and Escape to close. Times use a 24-hour clock.

**History** has what you sent from this app, also tests of drafts. It keeps the last 200 from each source, without the bodies of old responses.

**Server log** shows what the engine wrote. **Send to app** sends a push, a webhook or a message. See [Push notifications](./reference-settings-push.md).

To refuse calls that break your rules, set `"invalidRequests": "reject"` in `backend.json`.
