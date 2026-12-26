---
title: Choose a response by the request
summary: Send another response when a header, a param or the body matches.
screen: [endpoints]
keywords: [scenario, condition, when, match, matching, header, query, body, request, response]
level: advanced
questions: [How do I show an error state in my app?, How do I pick a response by header or query?]
---
# Choose a response by the request

A route can send another response when the request says so, for example an error when a header is missing. Your app does not change.

1. Open the route in Routes and choose Mock response.
2. In **Response**, pick one of the route's own responses, or make one with **New response**.
3. Open **Conditions**, add one and choose Save.
4. Keep Normal in Active response, with **Matching** beside it.

A condition names a part of the request, a name and a test. Header names ignore case. For the body, the name is a JSON path such as `$.user.id` or `$.items[0].sku`. The tests are `equals`, `contains`, `present`, `missing` and `matches`, which takes a regular expression of up to 200 characters. A pattern that could slow the backend down is refused.

A request must meet every condition of a response. The first response whose conditions fit is sent. More has Move earlier and Move later.

The order is fixed: the header `x-mockrain-scenario` with the name of a response, then the response chosen in Active response, then the first one whose conditions fit, then Normal.

In `backend.json` these responses are the `scenarios` of the route, and the conditions are `when`. Traffic shows how each response was chosen.

What a request must have at all is in Rules. The `missingHeaders` setting says what happens without a required header: `log` notes it, `reject` refuses the request.
