---
title: Let a person delete their account
summary: Add a route that removes the signed-in person with their rows, photo and sessions.
screen: [endpoints]
keywords: [delete account, close account, remove user, deleteMe, app store review, recipe]
level: testing
questions: [How do I test deleting an account?, What is removed with an account?]
---
# Let a person delete their account

The Mobile app preset has this route. For another backend, choose New route (+) in Routes, Sign in users, then Close the account. Or copy it to `endpoints` in `backend.json`:

```json
{ "id": "account.delete", "type": "auth", "action": "deleteMe", "auth": "bearer", "method": "POST", "path": "/auth/delete-account" }
```

1. Add a test person for this, because it cannot be undone. See the Log in as a test user page.
2. Sign in as that person and keep the `accessToken`.
3. Call the route with the token and the password:

```js
await fetch(`${baseUrl}/auth/delete-account`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: 'sampass' }),
});
```

4. The response is `{"success":true}`. The same token now returns 401, and signing in fails.

A wrong password returns an error for `body.password` and removes nothing. Show it next to the field in your app.

These are removed with the person: their sessions, their photo, and every row that belongs to them in a table whose routes have an `ownerField`. Rows of other people stay.

A person from `auth.seedUsers` does not come back after a restart. For the other account routes, see the Account actions page.
