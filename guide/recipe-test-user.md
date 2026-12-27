---
title: Log in as a test user
summary: Add a test account to the backend and sign in with it from Requests or your app.
screen: [requests, endpoints]
keywords: [login, sign-in, auth, user, account, token, bearer, seed, recipe]
level: testing
questions: [How do I log in as a test user?, How do I add a test account?]
---
# Log in as a test user

The Mobile app preset has the user `emilys` with the password `emilyspass`. The Shop API demo has `sam` with `sampass`. For another backend, first add a route and a user:

1. In **Routes**, choose **New route** (+), **Sign in users**, then **Log in** under **What it does**.
2. In **Data**, open **Users and tokens** and choose **Add user**. Type a username and a password.

Then sign in:

1. In **Requests**, send `POST {{baseUrl}}/auth/login` with a JSON body: `{ "username": "sam", "password": "sampass" }`.
2. The response has the user, an `accessToken` and a `refreshToken`. In **Tests**, copy `accessToken` into a variable named `token`. See [Chain requests with variables](./recipe-chain-requests.md).
3. For a route that needs a sign-in, open **Authorization**, choose **Bearer** and type `{{token}}`. Without a good token the route returns 401.

Your app does the same: it signs in, then sends the token in the `Authorization` header.

To have the same users in each copy of the backend, put them in `auth.seedUsers` of `backend.json`, with `username` and `password`. Saving the file makes the users that are new. Passwords are hashed.

A wrong username or password gets 400. The Mobile app preset returns 401. You can choose it in **Settings > Responses**, under **Status for a wrong password**.

To use a cookie in place of a token, change **Session mode** in **Settings > Sign-in and OAuth**.
