---
title: Routes
summary: The routes your app calls, what each one sends back, and how to call one yourself.
screen: [endpoints]
keywords: [route, endpoint, api, path, folder, tree, filter, tab, unsaved edits, scenario, response, active response, mock response, mock, hits, curl, header, example body, sign-in, send, address, params, last response, act as]
level: basics
questions: [How do I add a route?, How do I send a request to a route?, How do I copy a route as cURL?, How do I close a tab?]
---
# Work with routes

1. Start the backend and open **Routes**. In narrow windows, use the button beside the backend name to show the folders.
2. Search by method, path or note in **Filter routes**. Select a route to open a tab.
3. Choose **Send** below the editor or press ⌘↵ (Ctrl+Enter off a Mac). Check **Last response**.

Select the answer beside a path or use **Active response**. Outside fields, press 1–9 to choose a numbered response. Select a call to inspect it in **Traffic**. Use **Hide calls** or **Show calls** to adjust the workspace.

**Params**, **Headers** and **Body** affect this call only. **Act as** in **Headers** signs in a user. Choose **Open in Requests** to save the call.

- **Mock response** edits the answer.
- **Rules** sets request requirements.
- **Checks** lists OpenAPI violations.
- **Settings** has the other route options.

Choose **New route** (+), import a file or paste cURL commands. **More route actions** (⋯) includes **Import a file…** and exports.

Right-click a route or press Shift+F10 for **Duplicate**, **Copy URL**, **Copy as cURL** and **Delete**. A dot marks unsaved edits. Switching tabs keeps them. Closing asks first.

See [Show an error or empty state](./recipe-error-states.md) and [Local backend security](./reference-local-security.md).
