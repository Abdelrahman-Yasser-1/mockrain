---
title: Quick start for Kotlin
summary: Call your backend from an Android app and use 10.0.2.2 on the emulator.
screen: [connect]
keywords: [kotlin, android, okhttp, retrofit, emulator, cleartext, 10.0.2.2, snippet, quick start]
level: basics
questions: [How do I call my backend from Android?, How do I allow cleartext HTTP on Android?]
---
# Connect a Kotlin app

1. Start the backend and choose **Connect** in the header.
2. On **Your app**, set **Framework** to **Kotlin**.
3. Keep **Runs on** at **Android emulator**. It uses `10.0.2.2`, which is this computer. There, `localhost` is the emulator itself. For a real phone, pick **Phone on Wi-Fi** and keep the phone on the same Wi-Fi.
4. Copy the code into your app. It reads one route with `java.net.URL`, off the main thread. With OkHttp or Retrofit, use the same address. Retrofit needs a base URL that ends in `/`.
5. Add the `INTERNET` permission to your manifest.
6. Run your app and open **Traffic**. The request is at the top, with its status.

A `NetworkOnMainThreadException` or a cleartext error in Logcat means that the request never left the device. Check these:

- Android blocks plain HTTP by default. With an `http://` address, allow cleartext traffic for that host in your network security config, as the note under the code says.
- With HTTPS, the app trusts a certificate that you installed only if its network security config allows user certificates. A debug build is enough. **Copy CA to device**, on **Devices**, puts the certificate in the Download folder for you to install.

For each step of HTTPS, see [Trust HTTPS on a device](./troubleshoot-https-trust.md). For the emulator, see [Android emulator can't reach the backend](./troubleshoot-android-emulator.md).
