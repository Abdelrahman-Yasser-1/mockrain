---
title: Live requests
summary: Open a WebSocket or an event stream from the engine and watch its messages.
screen: [requests]
keywords: [websocket, ws, sse, event stream, server-sent events, live, realtime, message, subprotocol]
level: testing
---
# Watch a WebSocket or an event stream

1. Open **Requests**. In the list of methods, pick **WS** or **SSE** under **Live**.
2. Type the URL and choose **Connect**. The engine opens the connection and holds it, so CORS does not apply.
3. Look at **Messages**, newest last. Each row has its time, its direction and its first line. Choose a row to see the whole message and copy it.
4. For a WebSocket, write a message in the box under the list and choose **Send message**, or press ⌘↵ (Ctrl+Enter off a Mac). Pick **JSON** to check the message before it goes.
5. Choose **Disconnect**, or close the tab, to end it.

For a 404 like `No route for GET /chat.`, check the base path and route.

**Filter messages** finds one, and **Received** and **Sent** show one direction. **Clear** empties the list. The engine keeps the newest 1,000 messages of each connection. **Headers** shows the headers of the handshake.

A `Sec-WebSocket-Protocol` header offers its subprotocols, and the one that the server picked shows beside the status.

An event stream only receives. It opens as a GET, or as a POST when the request has a body, and each event shows its name.

**Code** writes a live request in JavaScript, Swift, Kotlin or Dart. A live request has no cURL form.

Live requests require a local engine. **Save** keeps the file. Folder runs skip live requests because they stay open. See [Requests](./requests.md).
