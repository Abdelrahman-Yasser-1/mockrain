---
title: Response settings
summary: Give every response one shape with a success wrapper, an error format, common headers and response templates.
screen: [settings]
keywords: [response, wrapper, envelope, error format, problem details, headers, template]
level: advanced
questions: [How do I wrap every response?]
---
# Response settings

**Settings > Responses** sets what every route shares, so no route repeats it.

1. Change what you need, as below.
2. Choose **Save**. It counts from the next request.

- **Wrap every success response** puts each success body inside the JSON that you write. The string `"{{body}}"` is replaced by the body of the route, so `{"data": "{{body}}"}` keeps arrays and objects as they are. Errors are not wrapped.
- **Error format** is the shape of the errors that the engine makes: wrong input (400), sign-in (401), not found (404), wrong method (405) and rate limits (429). It is "problem details" at first. The other two are a body with a `message`, and your own template, where `{{status}}`, `{{message}}` and `{{errors}}` are filled in.
- **Status for a wrong request** and **Status for a wrong password** set those two. See [Status for wrong input](./reference-validation-status.md).
- **Common headers** are added to every response. A header that a route sets wins.
- **Response templates** are bodies that you use again. Type a name, such as `notFound`, and choose **Add template**. Then write its status, body and headers.

To use a template, write `{ "template": "notFound", "with": { "message": "Gone" } }` as the body of a response. `{{with.message}}` in the template is filled in.

A route can have its own wrapper: open it in **Routes**, choose **Settings**, and see **Success wrapper** under **Around the response**.
