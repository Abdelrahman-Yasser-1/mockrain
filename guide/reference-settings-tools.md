---
title: Backup, OpenAPI check and types
summary: Back up, restore or remove a backend, compare it with an OpenAPI file, save TypeScript types and find its folder.
screen: [settings]
keywords: [backup, restore, zip, openapi, contract, check, typescript, types, folder, remove]
level: advanced
questions: [How do I restore a backup?]
---
# Backup, OpenAPI check and types

Open **Settings > Backup**. It has the tools for the whole backend.

To make a copy and open it again:

1. Choose **Export backup…**. It saves one zip with the definitions, the data and the media, without passwords for the server or certificates.
2. Choose **Restore into new folder…** and pick the file. In the desktop app, also pick an empty folder. The copy opens as a new backend.

A restore never changes the backend that you have. The copy gets a new signing secret, so old tokens stop working.

The other tools:

- **Check against OpenAPI file…** compares this backend with a contract, such as the `openapi.json` of your real API. The result lists each route that is missing here, has another method, or has other responses. Routes that exist only here are fine. Responses made by code can't be compared.
- **Save TypeScript types…** writes one file with a type for each table, content type, request and response. Save it again after the backend changes.
- **Open folder** shows the folder in your file manager. In a browser, use **Export backup…** to get the files.
- **Remove…** asks for the name of the backend, then stops it and takes it off the list. Its folder and data stay, so you can open it again.

From a terminal, use the `snapshot`, `check` and `types` commands. See [Command line](./reference-cli.md).
