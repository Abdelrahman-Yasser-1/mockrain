---
title: Responses in turn
summary: Send the next response for each request, or a random one, to test retries, polling and flaky networks.
screen: [endpoints]
keywords: [rotation, in turn, sequential, random, scenario, response, retry, polling, flaky, reset, seed]
level: advanced
questions: [How do I make a route fail twice and then succeed?, How do I get a different response on every call?]
---
# Responses in turn

A route can send a different response for each request.

1. Open the route in **Routes** and make its responses with **New response**, in the order that you want, such as `pending`, `stillPending` and `done` for a screen that asks again and again.
2. Keep **Normal** in **Active response**, and choose what happens under **When Normal is active**.
3. Send the route a few times and look at **Last response**.

The three choices:

- **Matching** is the first one. The first response whose conditions fit is sent, or Normal when none does.
- **In turn** sends the route's own responses one after the other, then the first again.
- **Random** sends any one of them each time.

**Start again** goes back to the first one. A restart of the backend does that too. **More**, in **Mock response**, has **Move earlier** and **Move later**.

A response that you choose in Active response comes first, and so does the header `x-mockrain-scenario`. **Not found**, **Rate limited** and **Server error** never take a turn, unless you save your own version of them.

In `backend.json` this is `rotation` on the route: `matching`, `sequential` or `random`. Start the backend with `--seed <text>` and the same requests get the same random picks. To start again from a script, send `POST /__admin/endpoints/<route id>/rotation/reset` with the admin token.

To choose by what the request says, see [Choose a response by the request](./scenario-conditions.md).
