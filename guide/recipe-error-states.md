---
title: Show an error or empty state
summary: Make one route send an error or an empty list, so you can see how your app handles it.
screen: [endpoints]
keywords: [scenario, response, error, empty, empty state, "404", "500", notFound, serverError, recipe]
level: testing
questions: [How do I show an empty state in my app?, How do I make an endpoint fail?]
---
# Show an error or empty state

Each route can send another response, such as an error or an empty list. Your app keeps calling the same address.

1. Start the backend and open the route in Routes.
2. For a quick error, choose it in **Active response**: Not found, Rate limited or Server error.
3. For an empty state, choose **New response** and pick a kind to start from.
4. In Mock response, write the body your app expects, such as `[]` or `{ "items": [] }`, and set the Status to 200. An error body works the same way, such as a 422 with a message. To give it a name such as `empty`, choose More, then Rename.
5. Test draft shows it without a change for your app. Save keeps it.
6. Choose it in Active response. Send shows what your app gets now.
7. Reload the screen in your app and check what it shows.
8. Choose Normal to go back, or Undo on the notice.

To pick a response for one request only, send the header `x-mockrain-scenario` with its name, for example from a test. The header wins over Active response. It also takes the built-in names `unauthorized`, `forbidden`, `unavailable` and `slow`, which waits 3 seconds.

To send a response only for some requests, see Choose a response by the request. To fail once or a few times, see Fail, then succeed.
