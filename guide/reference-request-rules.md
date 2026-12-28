---
title: Refuse a wrong request
summary: Make a fixed route check the body, so your app sees its field errors.
screen: [endpoints]
keywords: [request rules, body rules, invalidRequests, reject, schema, required, pattern, field errors]
level: advanced
questions: [How do I refuse a request with a wrong body?, How do I test field errors in a form?]
---
# Refuse a wrong request

A route with a fixed response can check its request too. Add `request` to the route in `backend.json`, with a JSON Schema for the body and `"invalidRequests": "reject"`:

```json
{
  "id": "messages.send",
  "type": "static",
  "method": "POST",
  "path": "/messages",
  "request": {
    "invalidRequests": "reject",
    "bodyRequired": true,
    "body": {
      "type": "object",
      "required": ["topic", "message"],
      "properties": {
        "topic": { "enum": ["bug", "idea"] },
        "message": { "type": "string", "minLength": 1, "maxLength": 2000 }
      }
    }
  },
  "body": { "success": true }
}
```

A body without a topic now gets 400, and the list of errors names the field: `body.topic`. For 422 in place of 400, see [Status for wrong input](./reference-validation-status.md).

Without `"reject"` the route answers as usual, and **Traffic** shows what was wrong.

`pattern` is not checked, because a regular expression from a file can block the whole backend.
