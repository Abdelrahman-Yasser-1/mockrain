---
title: Fields of a file
summary: Every field and limit of an image that a route answers with.
screen: [endpoints]
keywords: [file, format, width, height, style, colors, textColor, text, bytes, random, download, limits, range, etag]
level: advanced
questions: [How large can an image be?, Which fields does a file have?, Why does my image return 422?]
---
# Fields of a file

`file` takes the place of `body` in a `static` route and in any scenario. Only `format` is required.

- `format`: `png`, `jpeg` or `svg`.
- `width`, `height`: 1 to 8000 pixels, and 12 million pixels in all. Without them, 800 × 600, or 256 × 256 for initials.
- `style`: `plain`, `gradient`, `pattern` or `initials`.
- `colors`: one or two, such as `["#224466"]`. `textColor` is for the words.
- `text`: up to 500 characters. `\n` starts a line. Without it you see the size. `""` shows nothing.
- `bytes`: the exact length of the file, up to 500000000.
- `random`: `same` or `each-request`.
- `name`: the file name. `download`: `true` saves the file in place of showing it. An SVG is always saved.

`width`, `height` and `bytes` can be a value from the request:

```json
{ "id": "thumb", "type": "static", "method": "GET", "path": "/thumb",
  "file": { "format": "jpeg", "width": "{{query.w}}", "height": "{{query.h}}" } }
```

A value that is no number counts as left out. One that is too large becomes the limit.

These return an error in place of a file:

- 422: `bytes` is too small for the image, or PNG and JPEG lack a letter of `text`. They have Latin letters, with the accents of German, French and Spanish.
- 503: more than 100 images wait.

A file has an `ETag` and answers one `Range`. With `each-request` it has no ranges. WebP is not supported.
