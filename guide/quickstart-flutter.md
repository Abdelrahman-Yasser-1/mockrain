---
title: Quick start for Flutter
summary: Call your backend from a Flutter app on a simulator, an emulator or a phone.
screen: [connect]
keywords: [flutter, dart, http, android, ios, emulator, cleartext, snippet, quick start]
level: basics
questions: [How do I call my backend from Flutter?]
---
# Connect a Flutter app

1. Start the backend and choose **Connect** in the header.
2. On **Your app**, set **Framework** to **Flutter**.
3. Set **Runs on** to where your app runs. **iOS Simulator** uses `localhost`. **Android emulator** uses `10.0.2.2`, which is this computer. **Phone on Wi-Fi** uses the network address of this computer, and the phone must be on the same Wi-Fi.
4. Copy **Dart (package:http)** into your app. Add the `http` package to `pubspec.yaml`, and import `dart:convert` for `jsonDecode`.
5. Run your app and open **Traffic**. Your request is at the top, with its status.

If nothing arrives, check these:

- Android blocks plain HTTP by default. With an `http://` address, allow cleartext traffic for that host in the network security config of your app.
- With HTTPS on Android, the app trusts a certificate that you installed only if its network security config allows user certificates.
- A release build for Android needs the `INTERNET` permission in the main `AndroidManifest.xml`. A debug build adds it for you.
- On iOS, plain HTTP needs an App Transport Security exception. See [Quick start for Swift](./quickstart-swift.md).

For HTTPS on any device, see [Trust HTTPS on a device](./troubleshoot-https-trust.md). For the emulator, see [Android emulator can't reach the backend](./troubleshoot-android-emulator.md).
