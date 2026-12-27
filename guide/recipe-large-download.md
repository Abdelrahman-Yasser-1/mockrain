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

1. Make a route with a **Fixed response**, such as `GET /files/big`, and open **Mock response**.
2. In **What it sends**, choose **A document**. Under **More options**, write `50000000` in **Exact size in bytes**. With `{{query.bytes}}` your app chooses the size.
3. Choose **Save**, and download the file in your app. `Content-Length` is 50000000, and the file opens.
4. Make it slow. In **Settings** of the route, set **Network** to **Custom** and write 8000 in **Download (kbps, optional)**. Choose **Save route**. 50 MB now takes about 50 seconds.
5. Make it stop. Write 100 in **Dropped connections (%)**, and save. The connection closes after half of the file. Your app should say so and keep no broken file.
6. Remove the fault and go on from the middle. Send `Range: bytes=25000000-` and you get 206 with the second half.

The file is the same each time, so both halves fit together. The largest is 500 MB, and it takes no space on your disk.

For slow networks in all routes, see [Test offline and slow networks](./recipe-offline-slow.md). For every field, see [Fields of a file](./reference-response-files.md).
