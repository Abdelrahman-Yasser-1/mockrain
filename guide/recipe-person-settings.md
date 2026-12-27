---
title: Keep settings for each person
summary: One settings row for each signed-in person, with defaults until they save something.
screen: [endpoints, data]
keywords: [settings, preferences, single, one row, per person, defaults, toggle, recipe]
level: testing
questions: [How do I save the settings of each user?, How do I mock a settings screen?]
---
# Keep settings for each person

A settings screen reads one object and saves it. Each person has their own, so the path needs no id.

1. Make sure the backend has a sign-in route.
2. Add a table for the settings in **Data**, or in `collections` of `backend.json`. `person` is the id of the user, and `unique` keeps one row for each. Every other field needs a default.

```json
{ "name": "settings", "fields": [
  { "name": "person", "type": "number", "required": true, "unique": true },
  { "name": "news", "type": "boolean", "required": true, "default": true }
] }
```

3. In **Routes**, add two routes with **Serve a table**: **Get one record** and **Update a record**, each with **One row for each person**. Or copy them to `endpoints`:

```json
[
  { "id": "settings.get", "type": "crud", "collection": "settings", "action": "get", "single": true, "auth": "bearer", "ownerField": "person", "method": "GET", "path": "/settings" },
  { "id": "settings.save", "type": "crud", "collection": "settings", "action": "update", "single": true, "auth": "bearer", "ownerField": "person", "method": "PUT", "path": "/settings" }
]
```

4. Sign in and call `GET /settings`. The response is `{"news":true}`, the default. No row is saved yet.
5. Call `PUT /settings` with `{"news":false}`. Now `GET /settings` shows `false`, also after a restart.
6. Sign in as another person. They still see `true`.

Without a sign-in both routes return 401. For more, see [Actions of a table route](./reference-table-actions.md).
