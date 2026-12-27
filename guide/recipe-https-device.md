---
title: Use real HTTPS on a physical device
summary: Serve the backend over HTTPS and make a phone on your Wi-Fi trust it.
screen: [settings]
keywords: [https, certificate, phone, device, trust, mkcert, ios, android, recipe]
level: advanced
questions: [How do I serve HTTPS to my phone?, How do I call the backend over HTTPS from a real device?]
---
# Use real HTTPS on a physical device

A certificate needs mkcert on this computer. On macOS, install it with `brew install mkcert`.

1. Connect the phone and this computer to the same Wi-Fi, then start the backend.
2. Open **Settings > Server and HTTPS** and choose **Create certificate**. It covers `localhost` and the Wi-Fi address of this computer.
3. If **Save and restart** shows, choose it. If not, open the **Workspace** and choose **Restart** in the ⋮ menu of the backend.
4. Back in **Server and HTTPS**, find **Phone or tablet on Wi-Fi** and scan the code with the camera of the phone. It downloads the certificate.
5. Install the certificate and trust it in the settings of the phone. [Trust HTTPS on a device](./troubleshoot-https-trust.md) has the steps for iPhone and Android, with the configuration that an Android app can need.
6. Choose **Connect** in the header and copy the address of **Phone on Wi-Fi**. It now starts with `https://`. Use it as the API address of your app.
7. Send a request from the app. It shows in **Traffic**.

When this computer gets another Wi-Fi address, Server and HTTPS says "Your network address changed". Choose **Remake certificate**, then restart the backend. The phone needs no new certificate, but your app needs the new address.

To see which devices trust the certificate, see [Devices and HTTPS trust](./devices.md).
