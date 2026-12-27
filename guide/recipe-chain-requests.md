---
title: Chain requests with variables
summary: Copy a value from one response, like a login token, into the requests after it.
screen: [requests]
keywords: [variables, environment, chain, token, extract, tests, saved requests, recipe]
level: testing
questions: [How do I use a value from one response in the next request?, How do I chain requests?]
---
# Chain requests with variables

First make an environment that can keep values. `Local` cannot, but a copy of it can.

1. Open **Requests**. Choose **Environment: …** at the top right (⌘E), then **Manage environments**.
2. Choose `Local`, then **Duplicate**. Type a name, such as `Dev`.
3. Choose **Set active**, then **Back to requests**.

Now copy a value from one request to the next.

4. Send the first request, such as a login.
5. Open **Tests** and choose **Add variable**. Name it `token`, keep **JSON value** and type the path, such as `accessToken` or `data.items[0].id`. In the response, **Tree** copies the path of a value when you choose it.
6. Choose **Run checks again**. In the response, **Tests** shows the value. Choose **Put in …** to keep it in the environment.
7. In the next request, write `{{token}}` where it belongs: in the URL, a header, the body, or as the bearer token in **Authorization**. The chip under the URL shows the value. It is red when the value is missing.
8. Choose **Save** on each request and put them in one folder. Start the names with numbers, like `1 Login` and `2 Orders`.

When you run the folder, each value that a request copies is ready for the requests after it. To keep a value out of the saved file, mark the variable as a secret under **Manage environments**. Next: [Run my collection in CI](./recipe-collection-ci.md).
