---
title: Push notifications
summary: Save FCM or APNs credentials and send one test push to a real device token.
screen: [settings, traffic]
keywords: [push, notification, fcm, firebase, apns, device token, p8, service account]
level: advanced
questions: [How do I send a test push notification?]
---
# Push notifications

You can send a test push to a real device through Firebase or Apple. Routes do not send pushes.

1. Open **Settings > Push and webhooks**.
2. For Apple, choose **Add APNs key**, paste the .p8 key, fill in **Key id**, **Team id** and **Bundle id**, and choose **Save APNs key**. For Firebase, choose **Add service account**, paste the **Service account JSON** and choose **Save service account**.
3. Under **Send a test push**, pick the **Platform** and paste the **Device token** from your app.
4. Fill in **Title**, **Body** and **Data (JSON)** as you need. Without a title and a body it is a silent data push. For a development build with APNs, keep **Sandbox (development builds)** on.
5. Choose **Send test push**. The result shows if the provider accepted it, with its status and reason.

**Push history** lists each test. A push that the provider accepted has not always reached the device.

A key saves at once. It stays in `.data/secrets.json` in the folder of the backend, and it is never exported and never shown again. The app shows only the ids of the key, or the Firebase project. **Remove APNs key…** and **Remove service account…** take it away, after you confirm.

**Send to app**, in **Traffic**, sends this push too. It can also send a test event to a webhook, or a message to a WebSocket or server-events route. See [Traffic and History](./traffic.md).
