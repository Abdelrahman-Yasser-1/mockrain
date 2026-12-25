---
title: Built-in routes and their bodies
summary: What sign-in, register, OTP and user routes expect in the request body, and the example each one sends.
screen: [endpoints]
keywords: [auth, login, register, refresh, otp, forgot password, users, body, schema, example, docs, openapi]
level: advanced
questions: [What does the login route need in its body?, Where is the example body for sign-in?]
---
# Built-in routes and their bodies

Routes of type `auth` and `users` check their own request body. Each one publishes the same rules in `/__docs`, in the OpenAPI export and through `GET /__admin/endpoints/<route id>/request`, with an example that works.

- Login needs `username` and `password`. The example is the first user in `auth.seedUsers`.
- Refresh needs `refreshToken`, from the login answer.
- Register needs `username` and `password`.
- Forgot password needs `email`. OTP verify needs `target` and `code`, and its example uses the backend's `otpCode`. OTP resend needs `target`.
- Add user needs `username`. Update me and update user need nothing, and send only the fields that change.
- A GraphQL route needs `query`.

Without seed users the example is a made-up `username` and `password`. A wrong body answers 400 and names the field.

In Routes, the Request tab lists these rules and the example. Try it fills the example body, so Send works at once.

## Account actions

Use routes of type `auth`. The paths below are examples. Field errors use `invalidStatus`, or 400 if you leave it out.
Set `auth.loginFailureStatus` to 401 if your client expects that for a wrong username or password. It defaults to 400.

### Reset a password

1. Send `{"email":"river@example.test"}` to a POST route with action `forgotPassword`. Unknown addresses get the same success response.
2. To check the code first, send `{"target":"river@example.test","purpose":"reset-password","code":"123456"}` to `otpVerify`.
3. Send `{"email":"river@example.test","code":"123456","password":"Newpass123!"}` to POST `/auth/reset-password` with action `resetPassword`. Success ends all sessions.

Use the configured `auth.otpCode` (default `123456`). The code lasts ten minutes. A check keeps it valid. A reset uses it up.
A wrong, used or expired code returns `{"success":false}`. Five wrong attempts across both routes end the code.
To start over, repeat step 1 or send the target and purpose to `otpResend`. Without a reset route, OTP checks keep their old fixed-code behavior.

### Change a password

Use `updateMe` with `auth: "bearer"` on POST `/auth/change-password`. Send `currentPassword` and `password`.
Save the new access and refresh tokens from the response. All old sessions end. A wrong password gives an error on `body.currentPassword`.

### Set or remove a photo

Add a public GET `download` route such as `/media/:id` as the first download route. Use `photo` with `auth: "bearer"`
on PUT `/auth/me/photo`. Send `data` as base64 or a data URL such as `data:image/png;base64,...`.
Mockrain reads the first bytes to identify PNG, JPEG or WebP. Other files give an error on `body.data`.
A picture over `media.maxBytes` returns 413. The JSON request size limit also applies.

The response is the user. Open `image` to see the picture. Use the backend address your phone can reach when you upload.
Send `{"data":null}` to clear the picture. Replacing or clearing a picture deletes its file.

### Delete an account

Use `deleteMe` with `auth: "bearer"` on POST `/auth/delete-account`. Send `password` to confirm.
A wrong password gives an error on `body.password`. Success removes the user, sessions, reset code, photo
and rows whose `ownerField` holds the user's id.

### Sign out

For POST `/auth/logout` use `logout` with `auth: "none"`. Send a bearer access token, a JSON body with
`refreshToken`, or both for the same session. Repeating the request returns success.
Existing `auth: "bearer"` routes still require sign-in and sign out everywhere when you omit the refresh token.
