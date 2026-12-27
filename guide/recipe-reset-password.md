---
title: Set a new password with a code
summary: Test the forgot password screens of your app with a code that is always the same.
screen: [endpoints]
keywords: [forgot password, reset password, code, otp, one-time code, new password, recipe]
level: testing
questions: [How do I test forgot password?, Which code do I enter to reset a password?]
---
# Set a new password with a code

No email is sent. The code is `123456`, or what you set in `auth.otpCode`.

The Mobile app preset has these routes. For another backend, open **Routes** and choose **New route** (+), then **Sign in users**. Make one with **Forgot password** and one with **Set a new password with a code**. Or copy them to `endpoints` in `backend.json`:

```json
[
  { "id": "password.forgot", "type": "auth", "action": "forgotPassword", "method": "POST", "path": "/auth/forgot-password" },
  { "id": "password.reset", "type": "auth", "action": "resetPassword", "method": "POST", "path": "/auth/reset-password" }
]
```

Use the `email` of a person in your backend. In the Mobile app preset it is `emily.johnson@x.dummyjson.com`. Then follow the steps of your app:

1. Ask for a code: `POST /auth/forgot-password` with `{"email":"sam@example.com"}`. The response is a success for every address, so nobody learns who has an account.
2. Set the password: `POST /auth/reset-password` with `{"email":"sam@example.com","code":"123456","password":"newpass1"}`. The response is `{"success":true}`.
3. Sign in with the new password. The old one no longer works, and every device has to sign in again.

Test what can go wrong too. These return `{"success":false}`:

- a wrong code,
- a code that was used before,
- a code older than ten minutes.

After five wrong tries, ask for a new code. For the other account routes, see [Account actions](./reference-account-actions.md).
