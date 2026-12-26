---
title: Routes
summary: The routes your app calls, what each one sends back, and how to call one yourself.
screen: [endpoints]
keywords: [route, endpoint, api, path, folder, tree, filter, tab, unsaved edits, scenario, response, active response, mock response, mock, hits, curl, header, example body, sign-in, send, address, params, last response, act as]
level: basics
questions: [How do I add a route?, How do I send a request to a route?, How do I copy a route as cURL?, How do I close a tab?]
---
# Work with mocks

Start the backend and choose Routes. The tree at the left keeps routes in folders. Type in the filter to find a method, a path or a note. A status shows on a route whose response is not Normal. The ⋯ menu has Import a file and the exports.

Arrow keys move in the tree and Enter opens a route. Right-click a route, or press Shift+F10, for Send, Duplicate, Copy URL, Copy as cURL and Delete. In a narrow window, the button beside the logo opens the tree.

Every route opens in a tab. A dot marks unsaved edits: they stay while you use other tabs, and closing it asks first.

A tab starts with the full address. Send, or Command Enter (Control Enter off a Mac), calls the route from every view, and the last response shows below. Params, Headers and Body are only for this call: they stay until you close the tab. Act as, in Headers, signs the call in as one of your users.

The other views change the route. Active response chooses what your app gets, and Mock response edits it. Rules says what a request needs, Checks lists requests that broke the linked OpenAPI file, and Settings has everything else.

+ adds a route of any kind, or imports OpenAPI, Swagger, Postman, Mockoon, Insomnia, Bruno, HAR or cURL. A table route takes its fields from the table. Your role says what you can change.

See Local backend security.
