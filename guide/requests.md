---
title: Requests
summary: Build a request, send it from the engine and keep it as a file in the backend's folder.
screen: [requests]
keywords: [request, send, curl, collection, environment, variable, history, runner, postman, tests, checks]
level: testing
questions: [How do I send a request?]
---
# Send requests to any API

Requests sends HTTP from the engine, so CORS does not apply. Pick a method, type the URL and press Send, or Command (Control off a Mac) Enter.

Write `{{name}}` to use a variable. Chips under the URL show each value; a missing one is red. Local sets `baseUrl` to this backend's address. Environments, at the top of the list, edits the others. A folder can set variables and auth for its requests.

Authorization adds a Bearer, Basic or API key header (or query parameter), shown under Headers. A `{{variable}}` keeps tokens out of saved files.

Under Body, pick JSON, URL-encoded, Multipart, Raw or GraphQL, where Load schema lists operations and Ctrl+Space suggests fields.

Under Tests, add checks on the response and copy values into variables. They run after each send; Put in keeps copied values in the active environment. Settings covers redirects, timeouts and self-signed certs.

The response shows its status, time, size and body as Pretty, Raw, Tree or Preview. In Tree, a click copies a value's path. Save as response keeps it on a route.

Paste a cURL command into the URL to import it. Code writes it as cURL or in your language. Save keeps it as a file under `requests/` for git. Each saved request opens in a tab. Choose a folder to run, rename, reorder or move its requests. History has earlier sends; ⌘E opens the environment menu. In a narrow window, Saved requests opens the list.
