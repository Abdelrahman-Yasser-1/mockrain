---
title: Routes
summary: The routes your app calls, what each one sends back, and how to call one yourself.
screen: [endpoints]
keywords: [route, endpoint, api, path, folder, tree, filter, tab, unsaved edits, scenario, response, active response, mock response, mock, hits, curl, header, example body, sign-in, send, address, params, last response, act as]
level: basics
questions: [How do I add a route?, How do I send a request to a route?, How do I copy a route as cURL?, How do I close a tab?]
---
# Work with routes

1. Start the backend and open **Routes**. The tree has the routes in folders.
2. Type in **Filter routes** to find a method, a path or a note, then choose a route. It opens in a tab.
3. Choose **Send**, or press ⌘↵ (Ctrl+Enter off a Mac). The answer shows under **Last response**.

**Params**, **Headers** and **Body** are for this call only. **Act as**, in Headers, signs the call in as one of your users. To keep a call, choose **Open in Requests** and save it there.

The other views change the route for your app:

- **Active response**, above them, chooses what your app gets.
- **Mock response** edits that response.
- **Rules** says what a request needs.
- **Checks** lists the requests that broke the linked OpenAPI file.
- **Settings** has everything else.

To add a route, choose **New route** (+). Make it yourself, import a file or paste cURL commands.

Right-click a route, or press Shift+F10, for **Duplicate**, **Copy URL**, **Copy as cURL** and **Delete**. **More route actions** (⋯) has **Import a file…** and the exports. A status beside a route means that its response is not Normal.

A dot on a tab marks edits that are not saved. They stay while you use other tabs, and closing the tab asks first. In a narrow window, the button beside the logo opens the tree.

Next: [Show an error or empty state](./recipe-error-states.md). For routes that run your own code, see [Local backend security](./reference-local-security.md).
