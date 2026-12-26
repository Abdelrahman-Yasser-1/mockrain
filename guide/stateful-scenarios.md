---
title: Fail, then succeed
summary: Let one response hand over to another after a few requests or a matching request.
screen: [endpoints]
keywords: [scenario, response, then, after this, fail once, stateful, after, retry, fail, succeed, sequence]
level: advanced
questions: [How do I test a retry?, How do I make a route fail once?]
---
# Fail a few times, then succeed

Some code only runs when a request fails and the next try works, such as a retry.

**To fail once,** open the route in Routes and choose **New response**, then **Fail once**. The next request gets 500, and the one after it gets Normal again.

**To fail more often,** or in another way:

1. Make a response with New response, and give it a status such as 503.
2. In Mock response, open **After this**. Choose how many requests get this response, and which one comes next.
3. Save it, and choose it in Active response.

The next response can have its own After this, so one can lead to another. In place of a number you can write conditions: the first request that meets them still gets the old response, and the next one gets the new.

In `backend.json` this is `then` on a response in `scenarios`:

`"flaky": { "status": 503, "then": { "after": 2 } }`

It sends 503 for two requests and then Normal. `"then": { "when": [...] }` waits for a request, and `"scenario": "name"` says what comes next.

The change lasts until you choose another response, a test session starts again, or `backend.json` changes. A request with the header `x-mockrain-scenario` gets the response it names and does not count. Traffic shows "then" for requests after the change.
