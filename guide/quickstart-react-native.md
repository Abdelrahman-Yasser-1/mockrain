---
title: Quick start for React Native and Expo
summary: Use the right address for the iOS simulator, the Android emulator or a phone.
screen: [connect]
keywords: [react native, expo, ios, android, simulator, emulator, phone, snippet, quick start]
level: basics
questions: [How do I call my backend from React Native?, How do I reach my backend from Expo on a phone?]
---
# Connect a React Native or Expo app

1. Start the backend and choose **Connect** in the header.
2. On **Your app**, set **Framework** to **React Native / Expo**.
3. Set **Runs on** to where your app runs. The address changes with it. **iOS Simulator** uses `localhost`. **Android emulator** uses `10.0.2.2`, which is this computer. **Phone on Wi-Fi** uses the network address of this computer, and the phone must be on the same Wi-Fi.
4. For Expo, copy the line under **Expo (.env)** into `.env`, then restart the bundler. For bare React Native, copy the code under **React Native**.
5. Run your app and open **Traffic**. The request is at the top, with its status.

If nothing arrives, check that **Runs on** is where your app runs. On an Android emulator, `localhost` is the emulator itself. On a phone, scan the QR code first, to see if the phone can open the address.

With HTTPS, each device must trust the local certificate. On Android, the app also needs a network security config that allows user certificates, which is usually set for debug builds only. **Devices**, in the same window, shows the state of each device. See [Trust HTTPS on a device](./troubleshoot-https-trust.md) and [Phone can't reach the computer on Wi-Fi](./troubleshoot-lan-firewall.md).
