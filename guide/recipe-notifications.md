---
title: Build a notifications screen
summary: A list that loads page by page, an unread count, and routes that mark one or all as read.
screen: [endpoints, data]
keywords: [notifications, inbox, unread, badge, mark as read, infinite scroll, next page, cursor, recipe]
level: testing
questions: [How do I mock a notifications screen?, How do I load the next page of a list?, How do I show an unread badge?]
---
# Build a notifications screen

The Mobile app preset has all of this. For another backend, add a sign-in route and a table `notifications` with `person` (number), `title` (string) and `read` (boolean, default false). `person` is the id of the user who gets the row.

Then open **Routes**, choose **New route** (+) and **Serve a table**, and make four routes: **List records**, **Count records**, **Update a record** and **Update every matching record**. Or copy them to `endpoints` in `backend.json`:

```json
[
  { "id": "news.list", "type": "crud", "collection": "notifications", "action": "list", "listShape": "cursor", "auth": "bearer", "ownerField": "person", "hiddenFields": ["person"], "method": "GET", "path": "/notifications" },
  { "id": "news.unread", "type": "crud", "collection": "notifications", "action": "count", "countName": "unread", "where": { "read": false }, "auth": "bearer", "ownerField": "person", "method": "GET", "path": "/notifications/unread-count" },
  { "id": "news.read", "type": "crud", "collection": "notifications", "action": "update", "set": { "read": true }, "reply": "success", "auth": "bearer", "ownerField": "person", "method": "POST", "path": "/notifications/:id/read" },
  { "id": "news.readAll", "type": "crud", "collection": "notifications", "action": "updateAll", "set": { "read": true }, "reply": "success", "auth": "bearer", "ownerField": "person", "method": "POST", "path": "/notifications/read-all" }
]
```

1. Sign in and call `GET /notifications?limit=20`. The newest come first.
2. Send `next` from the response as `before` to get the next page. On the last page `next` is `null`.
3. Take the `id` of a row with `"read": false` and call `POST /notifications/<id>/read`. Then call `GET /notifications/unread-count`. The number is one lower.

For every setting, see [Actions of a table route](./reference-table-actions.md).
