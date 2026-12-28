---
title: Show an error or empty state
summary: Make one route send an error or an empty list, so you can see how your app handles it.
screen: [endpoints]
keywords: [scenario, response, error, empty, empty state, "404", "500", notFound, serverError, recipe]
level: testing
questions: [How do I show an empty state in my app?, How do I make a route fail?]
---
# Show an error or empty state

A route can send another response, such as an error or an empty list. Your app keeps calling the same address.

For an error:

1. Start the backend and open the route in **Routes**.
2. In **Active response**, choose **Not found**, **Rate limited** or **Server error**.
3. Reload the screen in your app and look at what it shows.
4. Choose **Normal** to go back, or **Undo** on the notice. When the backend stops, each route goes back to Normal too.

For an empty state, or your own error:

1. Choose **New response** and pick a kind to start from.
2. In **Mock response**, write the body that your app expects, such as `[]` or `{ "items": [] }`, and set **Status** to 200. For an error, use another status, such as 422.
3. Choose **Test draft**. You see the result, and your app still gets the old response.
4. Choose **Save and use**. Now your app gets it.

To give the response a name such as `empty`, choose **More**, then **Rename**.

To pick a response for one request only, for example from a test, send the header `x-mockrain-scenario` with its name. The header wins over Active response. It also takes `unauthorized`, `forbidden`, `unavailable` and `slow`, which waits 3 seconds.

To send a response only for some requests, see [Choose a response by the request](./scenario-conditions.md). To fail once or a few times, see [Fail, then succeed](./stateful-scenarios.md).
