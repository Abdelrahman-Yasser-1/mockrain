---
title: Import a collection
summary: Make routes from a Postman, Insomnia or Bruno collection, a Mockoon environment, a HAR file or cURL commands.
screen: [endpoints]
keywords: [import, postman, insomnia, bruno, mockoon, har, curl, collection]
level: basics
questions: [How do I import a Postman collection?]
---
# Import a collection

1. Start the backend and open **Routes**.
2. Choose **New route** (+), then **Import a file**. For cURL commands, choose **Paste cURL**.
3. Choose **Choose a file…**, or type an address under **From URL** and choose **Preview**. Nothing is written yet.
4. Read what the import adds, changes and deletes, then choose **Apply …**.

OpenAPI and Swagger files work the same way. This is what the other kinds give you:

- Postman: a collection exported as v2.0 or v2.1. Folders become tags, and each saved example becomes a response.
- Mockoon: an environment file. Each response keeps its headers and delay, and the prefix becomes the base path.
- Insomnia: a v4 export (JSON or YAML) or a v5 collection (YAML).
- Bruno: export the collection as JSON first. A single .bru file can't be read.
- HAR: what the network panel of a browser saves. Only requests that got JSON are kept. Numbers and ids in paths become parameters, so `/users/1` and `/users/2` make one route. Request headers and cookies are never kept.
- cURL: a text file with one or more commands, or the commands that you paste.

The first response with a 2xx status is the one your app gets. A request without a saved response gets 200 with an empty object, so edit it after the import. The warnings list what was skipped, such as scripts, Mockoon rules and HEAD requests.
