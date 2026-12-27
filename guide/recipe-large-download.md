---
title: Test a download with a large file
summary: Give your app a file of an exact size, slow it down, stop it in the middle and go on.
screen: [endpoints, settings]
keywords: [large file, download, progress bar, slow download, resume, range, bytes, 50 MB, recipe]
level: testing
questions: [How do I test a large download?, How do I test a progress bar?, How do I test a download that stops?]
---
# Test a download with a large file

Is your progress bar right, and what happens when the connection stops? Mockrain makes a file of any size for this.

1. Add this route to `backend.json`. The app chooses the size.

```json
{ "id": "big-file", "type": "static", "method": "GET", "path": "/files/big",
  "file": { "format": "jpeg", "bytes": "{{query.bytes}}", "name": "holiday", "download": true } }
```

2. Download `/files/big?bytes=50000000`. `Content-Length` is 50000000, and the file opens as an image.
3. Make it slow. Add `"network": { "preset": "custom", "downloadKbps": 8000 }` to the route. 50 MB now takes about 50 seconds.
4. Make it stop. Add `"faults": { "dropRate": 1 }`. The connection closes after half of the file. Your app should say so and keep no broken file.
5. Remove the fault and go on from the middle. Send `Range: bytes=25000000-` and you get 206 with the second half.

The file is the same each time, so both halves fit together. The largest is 500 MB, and it takes no space on your disk. For a document, use the format `pdf` or `docx`.

For slow networks in all routes, see [Test offline and slow networks](./recipe-offline-slow.md). For every field, see [Fields of a file](./reference-response-files.md).
