---
title: Quick start for Swift
summary: Call your backend from an iOS app with URLSession and allow plain HTTP if you need it.
screen: [connect]
keywords: [swift, ios, urlsession, ats, info.plist, simulator, iphone, snippet, quick start]
level: basics
questions: [How do I call my backend from Swift?, How do I allow plain HTTP on iOS?]
---
# Connect a Swift app

1. Start the backend and choose **Connect** in the header.
2. On **Your app**, set **Framework** to **Swift**.
3. Keep **Runs on** at **iOS Simulator**, which uses `localhost`. For an iPhone, pick **Phone on Wi-Fi** and keep the phone on the same Wi-Fi.
4. Copy the code into your app. It reads one route with `URLSession.shared.data(from:)`. Its `appending(path:)` needs iOS 16 or later.
5. Run your app and open **Traffic**. The request is at the top, with its status.

If Xcode shows an error in its console, the request did not reach the backend.

## Plain HTTP

App Transport Security blocks `http://` by default. Add an exception to `Info.plist`: `NSAllowsLocalNetworking` under `NSAppTransportSecurity`. On a phone, iOS can also ask for the Local Network permission the first time. Allow it.

## HTTPS

The simulator must trust the local certificate:

1. Choose **Connect**, then **Devices**.
2. Choose **Install CA** beside the simulator.
3. Restart your app.

For an iPhone, see [Trust HTTPS on a device](./troubleshoot-https-trust.md). If the backend still uses plain HTTP, choose **Create certificate** in **Settings > Server and HTTPS**. See [Use real HTTPS on a physical device](./recipe-https-device.md).
