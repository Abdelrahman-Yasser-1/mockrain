---
title: Trust HTTPS on a device
summary: Make a simulator, an emulator, a phone or a browser accept the local HTTPS certificate.
screen: [connect]
keywords: [https, certificate, trust, android, ios, error]
level: basics
questions: [How do I use real HTTPS on a physical device?]
---
# When HTTPS fails on a device

Each device decides which certificates it trusts, so a certificate can be ready on this computer while a device rejects it.

1. Open **Settings > Server and HTTPS**. If it says **HTTPS is off**, choose **Create certificate**.
2. Find your device under **Trusted on** and use the button in its row. The desktop app has it, the browser dashboard does not.
3. Run your app again.

For an iOS simulator, choose **Install CA**. For the browsers of this computer, choose **Trust on this computer…**.

For an Android emulator, or a device on USB, choose **Copy CA to device**. Then choose **Open security settings** and install the file from the Download folder as a CA certificate.

For a phone on Wi-Fi, scan the code under **Phone or tablet on Wi-Fi**. It downloads the certificate.

- On an iPhone, install the profile in "Settings, General, VPN & Device Management". Then turn on full trust in "General, About, Certificate Trust Settings".
- On Android, install it as a CA certificate in the security settings.

An Android app also needs a network security configuration that trusts the certificates of the user. Debug builds often have it.

After you change networks, Server and HTTPS can say "Your network address changed". Choose **Remake certificate**, then restart the backend.

To see every device in one list, see [Devices and HTTPS trust](./devices.md).
