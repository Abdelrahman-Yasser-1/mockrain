---
title: Export the backend
summary: Save the routes as an OpenAPI document or a Postman collection, or the whole backend as an archive.
screen: [endpoints]
keywords: [export, postman, openapi, swagger, archive, backup, collection, download]
level: basics
questions: [How do I export OpenAPI?]
---
# Export the backend

1. Start the backend and open **Routes**.
2. Choose **More route actions** (⋯) above the list of routes.
3. Choose one of the exports. Each one saves one file.

**Export OpenAPI document** is the description that the backend also serves at `/__docs/openapi.json`. Use it to generate a client, or give it to a team that writes the real API.

**Export Postman collection** has one request for each route, in a folder for each tag. The address of the backend is in the `baseUrl` variable, so the requests work at once while the backend runs. Put a sign-in token in the `token` variable for routes that need one. Each response of a route is a saved example, and its request carries the `x-mockrain-scenario` header that picks it. A route without an example gets one made from its schema.

**Export backend archive (.zip)** is the same file as **Export backup…** in **Settings**: the definitions, the data and the media, without secrets or certificates. It needs the admin role on a team server.

From a terminal, `export <dir> --to openapi` or `--to postman` prints the file, and `--out <file>` writes it. `--base-url` sets the address in a Postman collection. The archive is `snapshot export <dir> <file.zip>`. For all commands, see [Command line](./reference-cli.md).
