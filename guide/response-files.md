---
title: Images and documents in a response
summary: Answer with an image or a document that Mockrain makes, with the size, the look and the words you choose.
screen: [endpoints]
keywords: [image, picture, photo, png, jpeg, svg, avatar, initials, random image, document, pdf, docx, word, csv, txt, invoice, report, binary, file]
level: testing
questions: [How do I return an image from a route?, How do I return a PDF from a route?, How do I write a value from the request on an image?, How do I get a new image for each request?]
---
# Images and documents in a response

A route can answer with a file in place of JSON. Mockrain makes it, so you need no files and no other website. Write `file` where `body` would be, in `backend.json` or with an AI agent.

A photo of a person, with the first letters of a name from the address:

```json
{ "id": "person-photo", "type": "static", "method": "GET", "path": "/people/:id/photo",
  "file": { "format": "png", "width": 256, "height": 256, "style": "initials", "text": "{{query.name}}" } }
```

An invoice as a PDF:

```json
{ "id": "invoice", "type": "static", "method": "GET", "path": "/invoices/:id",
  "file": { "format": "pdf", "title": "Invoice {{params.id}}", "text": "Customer: {{fake.name}}\nTotal: 28.00", "name": "invoice-{{params.id}}" } }
```

The other formats are `jpeg`, `svg`, `docx`, `csv` and `txt`. Leave out what you do not care about: Mockrain chooses the look and writes text.

The same address always gives the same file. Add `"random": "each-request"` for a new one each time.

A scenario takes `file` too. Status, headers, delays and errors work as they do for JSON.

To put the address of a file in JSON, write `{{fake.image 400 300 png 'Red shoes'}}` or `{{fake.document 3 pdf params.id}}`, which has 3 pages.

PNG, JPEG and PDF have no Arabic letters. Use `svg` or `docx` for them.

See [Fields of a file](./reference-response-files.md) and [Test a download with a large file](./recipe-large-download.md).
