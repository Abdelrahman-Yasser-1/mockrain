---
title: Fields of a file
summary: Every field and limit of an image or a document that a route answers with.
screen: [endpoints]
keywords: [file, format, width, height, style, colors, textColor, text, pages, rows, paper, a4, letter, sideways, title, bytes, random, download, limits, range, etag]
level: advanced
questions: [How large can an image be?, How many pages can a PDF have?, Which fields does a file have?, Why does my image return 422?]
---
# Fields of a file

**Mock response** has these fields. In `backend.json`, `file` takes the place of `body`. Only `format` is required.

## Images: `png`, `jpeg`, `svg`

- `width`, `height`: 1 to 8000 pixels, 12 million in all. Usually 800 × 600.
- `style`: `plain`, `gradient`, `pattern` or `initials`.
- `colors`: one or two, such as `["#224466"]`. `textColor`: for the words.
- `text`: up to 500 characters, or the size.

## Documents: `pdf`, `docx`, `csv`, `txt`

- `pages`: up to 500. For `csv`, `rows`: up to 100000 and 32 MB, usually 100.
- `paper`: `a4` or `letter`. `sideways`: `true`. Only `pdf` and `docx`.
- `title`: up to 200 characters, not for `csv`.
- `text`: up to 20000 characters. For `csv`, up to 50 columns, then your own rows: `"id,name\n1,Mona"`.

## All files

- `bytes`: the exact length, up to 500000000. Not with `rows`.
- `random`: `same` or `each-request`, without ranges.
- `name`: the file name. `download`: `true` saves an image. Documents and SVG are always saved.

`width`, `height`, `pages`, `rows` and `bytes` can come from the request:

```json
{ "id": "thumb", "type": "static", "method": "GET", "path": "/thumb",
  "file": { "format": "jpeg", "width": "{{query.w}}", "height": "{{query.h}}" } }
```

Larger values become the limit.

## Errors

- 422: `bytes` is too small, a table is too long, or a letter is missing. PNG and JPEG have those of English, German, French and Spanish, and PDF those of Western Europe.
- 503: more than 100 files wait.

WebP is not supported.
