---
title: Requests
summary: Build a request, send it from the engine and keep it as a file in the backend's folder.
screen: [requests]
keywords: [request, send, curl, collection, environment, variable, history, runner, postman, tests, checks]
level: testing
questions: [How do I send a request?]
---
# Send requests to any API

1. Open **Requests** and choose **New request**.
2. In the bar below the editor, pick a method, type a URL and choose **Send**, or press ⌘↵ (Ctrl+Enter off a Mac). The engine sends it, so CORS does not apply.
3. Read the status, the time and the body. **Tree** copies the path of a value when you choose it. **Save as response** keeps the answer on a route.
4. Choose **Save**. The request is a file under `requests/`, ready for git.

Paste a cURL command into the URL to import it. **Code** writes the request as cURL or in your language.

The parts of a request:

- **Authorization** adds a bearer token, a basic sign-in or an API key.
- **Body** can be JSON, a form, files, text or GraphQL, where **Load schema** lists the operations.
- **Tests** checks the response and copies values into variables. They run after each send.
- **Settings** has redirects, the timeout and certificates.

Write `{{name}}` to use a variable. A chip under the URL shows its value, or is red when it is missing. `{{baseUrl}}` is the address of this backend. **Environment: …** (⌘E) changes the environment, and **Manage environments** edits its variables. See [Chain requests with variables](./recipe-chain-requests.md).

Choose a folder to rename, order, move or run its requests. **History** has what you sent before. In a narrow window, **Saved requests** opens the list.

For a WebSocket or an event stream, see [Live requests](./requests-live.md).
