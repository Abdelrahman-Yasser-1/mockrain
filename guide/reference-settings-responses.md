---
title: Response settings
summary: Give every response one shape with a success wrapper, an error format, common headers and response templates.
screen: [settings]
keywords: [response, wrapper, envelope, error format, problem details, headers, template]
level: advanced
questions: [How do I wrap every response?]
---
# Responses

The Responses section in Settings sets the defaults for every endpoint, so each endpoint does not repeat them. An endpoint can set its own.

**Wrap every success response** puts each success body inside a wrapper you write in Success wrapper. The string `"{{body}}"` is replaced by the endpoint's body, so `{"data": "{{body}}"}` keeps arrays and objects as they are. Errors are not wrapped.

**Validation status** goes at the top level of `backend.json`. By default an invalid field gives 400 and a taken value gives 409. To use 422 for both, add the setting like this.

```json
{
  "name": "Mobile app",
  "invalidStatus": 422
}
```

Use 400 for both if your client expects it. Remove the setting to restore the defaults. You can also read or replace the response settings at `/__admin/settings/responses` with GET or PUT. Include your other response settings when you save. In a PUT, leaving out `invalidStatus` keeps its value. Send `"invalidStatus": null` to reset it.

For example, a taken username now gives 422 with `body.username` in the errors list. The same rule covers invalid fields in accounts, rows, content queries and rejected requests on static routes. It leaves malformed JSON, wrong login credentials and your own response codes alone.

**Error format** sets the shape of errors the engine makes, such as validation (400 by default), sign-in (401), not found (404), wrong method (405) and rate limits (429):

- Problem details (application/problem+json), the default.
- dummyjson style, with a `message` field.
- Custom template, where `{{status}}`, `{{message}}` and `{{errors}}` are filled in.

**Common headers** are added to every endpoint's responses. Headers set on an endpoint win.

**Response templates** are responses you reuse. Type a name in New template name and choose Add template. Delete removes one from the draft. A name starts with a letter and holds letters, digits, `-` and `_`. Each template has a Status, a body and headers. Use one as an endpoint or scenario body with `{ "template": "notFound", "with": { "message": "Gone" } }`, and `{{with.message}}` is filled in.

Changes wait in the save bar with the other settings. Save writes them, and they apply to the next request.

In an endpoint's form, Success wrapper under Answer shape can be Same as the backend, No wrapper, or a template.
