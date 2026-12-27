---
title: Profile photo
summary: Let people set, replace and remove their own photo.
screen: [endpoints]
keywords: [photo, avatar, picture, image, base64, media, upload, maxBytes, profile]
level: advanced
questions: [How does a person set a profile photo?, Why is my photo refused?]
---
# Profile photo

It needs two routes:

1. In **Routes**, choose **New route** (+) and **Serve files**. This first route must be public, so a phone can open the picture.
2. Choose **New route** again and **Sign in users**, then **Set or remove the profile photo** under **What it does**.

In `backend.json` they are:

```json
[
  { "id": "media.download", "method": "GET", "path": "/media/:id", "type": "download" },
  { "id": "account.photo", "method": "PUT", "path": "/auth/me/photo", "type": "auth", "action": "photo", "auth": "bearer" }
]
```

Send the picture as text in `data`: base64, or a data URL such as `data:image/png;base64,...`. The response is the person, and `image` holds the address of the picture. It uses the address you sent the request to, so upload through one that your phone can reach.

- `{"data": null}` removes the picture.
- A new picture replaces the old one, and the old file is deleted.
- Mockrain looks at the first bytes. It takes PNG, JPEG and WebP and refuses everything else.
- A picture larger than `media.maxBytes` gets 413. The limit for JSON bodies counts too, and base64 is a third larger than the file.

To use it in your app, see [Add a profile photo](./recipe-profile-photo.md).
