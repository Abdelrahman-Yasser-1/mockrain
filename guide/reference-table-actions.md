---
title: Actions of a table route
summary: What a route of type crud can do with the rows of a table, with a short example of each action.
screen: [endpoints]
keywords: [crud, action, list, cursor, before, values, count, updateAll, partial, where, set, single, reply, ownerField, unread, settings]
level: advanced
questions: [How do I count unread rows?, How do I mark every row as read?, How do I keep one settings row per person?]
---
# Actions of a table route

To make one, open **Routes**, choose **New route** (+) and **Serve a table**. The form has every action and setting here, with an example of the response. In `backend.json` it is a route of type `crud` with a `collection` and an `action`:

- `list` GET `/notes`. For endless lists add `"listShape":"cursor"`. It responds `{"notes":[…],"next":42}`, newest first. Send `next` as `before` to get the following page. It is `null` on the last one.
- `get` GET `/notes/:id`, `create` POST `/notes`
- `update` PUT, PATCH or POST `/notes/:id`. A PUT replaces the row. With `"partial":true` it changes only what you send, as PATCH and POST do.
- `delete` DELETE `/notes/:id`
- `values` GET `/notes/topics`, with `"field":"topic"`: `["news","sale"]`
- `count` GET `/notes/unread`, with `"countName":"unread"`: `{"unread":3}`
- `updateAll` POST `/notes/read-all`: changes every matching row, all or none.

More settings:

- `"where":{"read":false}` keeps a route to matching rows.
- `"set":{"read":true}` always writes these values. The request needs no body.
- `"reply":"success"` responds `{"success":true}` after a write.
- `ownerField` with `"auth":"bearer"` keeps every action to the rows of the signed-in person. Other rows respond 404.
- `"single":true` on `get` and `update` keeps one row per person, for settings. The path has no `:id`. Until something is saved it shows the defaults of the fields.

A setting that cannot work stops the backend from loading, and the message says what to change. For an example, see [Build a notifications screen](./recipe-notifications.md).
