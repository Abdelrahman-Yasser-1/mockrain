---
title: Add a profile photo
summary: Send a photo from your app, show it, replace it and remove it.
screen: [endpoints]
keywords: [profile photo, avatar, upload photo, camera, image picker, base64, recipe]
level: testing
questions: [How do I test a profile photo?, How do I send a photo from my app?]
---
# Add a profile photo

The Mobile app preset has both routes. For another backend, make the two routes from [Profile photo](./reference-account-photo.md).

1. Sign in and keep the `accessToken`.
2. In your app, read the chosen picture as base64 and send it. Make it smaller first: phones take large pictures.

```js
const response = await fetch(`${baseUrl}/auth/me/photo`, {
  method: 'PUT',
  headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ data: base64 }),
});
const person = await response.json();
```

3. Show `person.image`. It is the full address of the picture, and it opens without a sign-in.
4. Send another picture. `image` has a new address, and the old one returns 404. Your app never shows an old photo from its cache.
5. Send `{ "data": null }` to remove the photo. `image` is empty again, so show a placeholder.

Test the errors too. Text that is not a picture returns an error for `body.data`. A picture that is too large returns 413.

On a phone, use the address of your computer as `baseUrl`, not `localhost`, or the phone cannot open the picture. For the types and the size limit, see [Profile photo](./reference-account-photo.md).
