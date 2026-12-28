---
title: Status for wrong input
summary: Send 422 in place of 400 and 409 when a field is wrong or a value is taken.
screen: [settings]
keywords: [validation, invalidStatus, status 422, status 400, status 409, taken, field errors]
level: advanced
questions: [How do I get 422 for a wrong field?]
---
# Status for wrong input

A wrong field gets 400. A value that is taken, such as a username that somebody has, gets 409. Many servers use 422 for both. To do the same:

1. Open **Settings > Responses**.
2. Set **Status for a wrong request** to **422 for both**.
3. Choose **Save**.

Or add one line at the top level of `backend.json`:

```json
{
  "name": "Mobile app",
  "invalidStatus": 422
}
```

A taken username now gets 422, and the list of errors names the field: `body.username`. Use 400 if your app expects 400 for both. Remove the line to go back to 400 and 409.

This changes the status for wrong fields in accounts, tables and content, for a taken value, and for [requests that a route rejects](./recipe-refuse-wrong-body.md).

It does not change a body that is not valid JSON, a wrong password at sign-in, or a status that you wrote yourself.

Over the admin API it is part of the response settings at `/__admin/settings/responses`. GET reads them. PUT replaces them, so send your other response settings too. A PUT without `invalidStatus` keeps the value, and `"invalidStatus": null` removes it. `loginFailureStatus`, for a wrong sign-in, works the same way there.

For the shape of the errors, see [Response settings](./reference-settings-responses.md).
