---
title: Account actions
summary: Let people reset or change their password, sign out and delete their account.
screen: [endpoints]
keywords: [auth, resetPassword, updateMe, deleteMe, logout, reset code, change password, delete account, loginFailureStatus]
level: advanced
questions: [How does a person reset a password?, How do I delete an account from the app?]
---
# Account actions

To make one, open **Routes**, choose **New route** (+) and **Sign in users**, and pick it under **What it does**. In `backend.json` each one is a route of type `auth` with an `action`. A wrong field gets 400, or 422 if you set `invalidStatus`.

## Reset a password

A POST route with `forgotPassword` starts it. `otpVerify` with the purpose `reset-password` can check the code first. `resetPassword` takes `email`, `code` and `password`, and ends every session. A wrong, used or old code gets `{"success":false}`. A code lasts ten minutes and five wrong tries. Asking again starts over. The code is `auth.otpCode`, normally `123456`.

## Change a password

Use `updateMe` with `auth: "bearer"`. Send `currentPassword` and `password`. The response holds new tokens, and every other session ends.

## Delete an account

Use `deleteMe` with `auth: "bearer"` and send `password`. It removes the person, their sessions, their photo and every row whose `ownerField` is theirs.

## Sign out

With `auth: "none"`, `logout` ends the session of the refresh token or access token you send, and a repeat is fine. With `auth: "bearer"` it needs a sign-in, and without a refresh token it ends every session.

## Wrong name or password

Signing in with one gets 400. If your app expects 401, choose it in **Settings > Responses**, under **Status for a wrong password** (`auth.loginFailureStatus`).

Step by step: [Set a new password with a code](./recipe-reset-password.md) and [Let a person delete their account](./recipe-delete-account.md).
