---
title: Android emulator can't reach the backend
summary: Use 10.0.2.2 from the Android emulator because localhost there is the emulator itself.
screen: [connect]
keywords: [android, emulator, 10.0.2.2, localhost, adb, cleartext, connection refused]
level: basics
questions: [Why can't the Android emulator reach localhost?]
---
# When the Android emulator can't connect

Inside the Android emulator, `localhost` and `127.0.0.1` mean the emulator itself, not your computer. Nothing listens there, so the request fails.

1. Start the backend and choose **Connect** in the header.
2. Copy the address of **Android emulator**. It uses `10.0.2.2`, which is your computer as the emulator sees it, with the same port.
3. Use it as the API address of your app, and run the app again.
4. Open **Traffic**. The request is at the top.

If it still fails, check these:

- The backend runs. **Connect** shows its addresses only after it starts.
- For plain HTTP, Android blocks cleartext traffic by default. Allow it for `10.0.2.2` in the network security config of your app.
- For HTTPS, the emulator must trust the local certificate, which already covers `10.0.2.2`. See [Trust HTTPS on a device](./troubleshoot-https-trust.md).
- **Devices**, in **Connect**, lists the emulator when `adb` can see it, with its address and whether it trusts the certificate.

The app does not set up `adb reverse` for you. If you set it up yourself, `localhost` in the emulator reaches your computer, but the address in **Connect** stays `10.0.2.2`.

For the code of your app, see [Quick start for Kotlin](./quickstart-kotlin.md).
