---
title: OAuth sign-in mock
summary: Test Sign in with Google, Apple or GitHub style flows against this backend's app users.
screen: [settings]
keywords: [oauth, openid, oidc, sign in, google, apple, github, pkce, client, redirect]
level: advanced
questions: [How do I test OAuth sign-in?]
---
# OAuth sign-in mock

The backend can act as an OAuth 2.0 and OpenID provider. Your app signs in with the authorization code flow with PKCE, as one of the app users of this backend, and gets the tokens of this backend.

1. Open **Settings > Sign-in and OAuth** and turn on **OAuth mock**.
2. Under **Look like**, pick **Google**, **Apple**, **GitHub** or **Generic**. It picks the claim names of the ID token and userinfo.
3. Choose **Add client**. Fill in **Client id** and a redirect URI. **Add redirect URI** adds another. A redirect must match exactly.
4. Choose **Save**. The mock, its clients and the token lifetimes save together.
5. Copy the addresses under **Addresses to paste** into the sign-in library of your app. With a client, there is also a config for react-native-app-auth.
6. Sign in from your app. The page lists the app users: pick one, or "Deny".

If your app needs a client secret, choose **Make a client secret for …** after you save the client. The secret shows once. Making a new one or removing it asks first, because the old one stops working. PKCE with S256 is always required.

The mock never calls Google, Apple or GitHub. To add a user to sign in with, see [Tables and users](./data.md).
