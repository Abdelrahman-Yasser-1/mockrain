---
title: Routes
summary: The routes your app calls, what each one sends back, and how often it was hit.
screen: [endpoints]
keywords: [route, endpoint, api, path, folder, tree, filter, tab, unsaved edits, scenario, response, mock, hits, curl, header, example body, sign-in]
level: basics
questions: [How do I add a route?, How do I copy a route as cURL?, How do I close a tab?]
---
# Work with mocks

Start the backend and choose Routes. The tree at the left keeps routes in folders, by their first tag or the first part of their path. Type in the filter to find a method, a path or a summary; the button beside it has more filters. A status shows on a route whose response is not Normal. The ⋯ menu has Import a file and the exports.

Arrow keys move in the tree and Enter opens a route. Right-click a route, or press Shift+F10, for Send, Duplicate, Copy URL, Copy as cURL and Delete. Delete offers Undo. Drag the edge of the tree to change its width. In a narrow window, the button beside the logo opens the tree.

Every route opens in a tab. A dot marks unsaved edits: they stay while you use other tabs, and closing the tab asks first. In the desktop app, Command W (Control off a Mac) closes a tab and Shift Command W the window. Control Tab goes to the next tab, Control Shift Tab to the one before.

In a tab, Request holds the params, headers and body. Responses edits the scenarios; Make live pins one. Try it sends a real request. Checks lists requests that broke the linked OpenAPI file.

+ adds a route, or imports OpenAPI, Swagger, Postman, Mockoon, Insomnia, Bruno, HAR or cURL. A table route takes its fields from the table. What you can change depends on your role.

See Local backend security.
