---
title: Show an error or empty state
summary: Make one endpoint answer with an error or an empty list so you can see how your app handles it.
screen: [endpoints]
keywords: [scenario, error, empty, empty state, "404", "500", notFound, serverError, recipe]
level: testing
questions: [How do I show an empty state in my app?, How do I make an endpoint fail?]
---
# Show an error or empty state

Each endpoint can switch to a scenario: a canned answer such as an error or an empty list. Your app keeps calling the same address.

1. Start the backend and open Routes in the sidebar.
2. For a quick error, choose it in **Active response**, above the route's tabs: Not found, Rate limited or Server error. Every endpoint also has the built-in scenarios `unauthorized`, `forbidden`, `unavailable` and `slow`, which waits 3 seconds.
3. For an empty state, choose Edit on the row. Under Scenarios, choose Add scenario.
4. Type a Name such as `empty`, leave Status at 200 and write the body your app expects, such as `[]` or `{ "items": [] }`. A scenario can also hold an error body, such as a 422 with a message. Choose Save endpoint.
5. Choose `empty` in Active response. The next request gets that answer.
6. Reload the screen in your app and check what it shows.
7. Choose Normal to go back, or Undo on the notice.

To pick a scenario for one request only, send the header `x-mockrain-scenario` with its name, for example from a test. The header wins over Active response.

To pick a scenario from the request itself, such as a query value, see the Scenario conditions page. To fail a few times and then succeed, see the Fail, then succeed page.
