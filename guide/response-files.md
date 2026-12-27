---
title: Images and documents in a response
summary: Answer with an image or a document that Mockrain makes, with the size, the look and the words you choose.
screen: [endpoints]
keywords: [image, picture, photo, png, jpeg, svg, avatar, initials, random image, document, pdf, docx, word, csv, txt, invoice, report, binary, file]
level: testing
questions: [How do I return an image from a route?, How do I return a random image?, How do I return a PDF from a route?, How do I write a value from the request on an image?, How do I get a new image for each request?]
---
# Images and documents in a response

A route can answer with a file in place of JSON. Mockrain makes it, so you need no files and no other website.

1. Open a route that sends a **Fixed response**, and choose **Mock response**.
2. In **What it sends**, choose **An image** or **A document**. The preview shows what your app gets, and its size.
3. Change what you care about: **Format**, the size and **Words**. The rest is under **More options**, such as **Look** and **File name**.
4. Choose **Test draft** to try it, then **Save**.

Mockrain chooses what you leave empty. Any other response of a route can send a file too, also with an error status.

The same address always gives the same file. For a new one each time, turn on **A new one for each request**.

Sizes and words can come from the call. A photo with the first letters of a name has the look **Initials of a name** and the name `{{query.name}}`. In `backend.json` it looks like this:

```json
{ "id": "person-photo", "type": "static", "method": "GET", "path": "/people/:id/photo",
  "file": { "format": "png", "style": "initials", "text": "{{query.name}}" } }
```

To put the address of a file in JSON, write `{{fake.image 400 300 png 'Red shoes'}}` or `{{fake.document 3 pdf params.id}}`, which has 3 pages.

PNG, JPEG and PDF have no Arabic letters. Use SVG or Word for them.

See [Fields of a file](./reference-response-files.md) and [Test a download with a large file](./recipe-large-download.md).
