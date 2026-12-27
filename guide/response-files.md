---
title: Images in a response
summary: Answer with an image that Mockrain makes, with the size, the look and the words you choose.
screen: [endpoints]
keywords: [image, picture, photo, png, jpeg, svg, avatar, thumbnail, initials, random image, binary, file]
level: testing
questions: [How do I return an image from a route?, How do I write a value from the request on an image?, How do I get a new image for each request?]
---
# Images in a response

A route can answer with an image in place of JSON. Mockrain makes it, so you need no files and no other website. Write `file` where `body` would be, in `backend.json` or with an AI agent.

A photo of a person, with the first letters of a name from the address:

```json
{ "id": "person-photo", "type": "static", "method": "GET", "path": "/people/:id/photo",
  "file": { "format": "png", "width": 256, "height": 256, "style": "initials", "text": "{{query.name}}" } }
```

Open `/people/7/photo?name=Mona%20Haddad` and you see MH.

Leave out what you do not care about. Mockrain chooses the colours and the style, and the same address always gives the same image. Add `"random": "each-request"` for a new one each time.

A scenario takes `file` too, so one route can give a photo, a broken photo or a slow one. Status, headers, delays and errors work as they do for JSON.

To put the address of an image in JSON, write `{{fake.image 400 300 png 'Red shoes'}}`. The words can come from the request: `{{fake.image 400 300 png params.id}}`.

PNG and JPEG have no Arabic letters. Use `svg` for them.

For every field and limit, see [Fields of a file](./reference-response-files.md). To test a slow download, see [Test a download with a large file](./recipe-large-download.md).
