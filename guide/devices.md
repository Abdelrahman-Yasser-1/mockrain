---
title: Devices and HTTPS trust
summary: See each simulator, emulator, phone on your Wi-Fi and browser, its address and whether it trusts the local CA.
screen: [connect]
keywords: [devices, simulator, emulator, android, ios, wifi, network, certificate, trust, ca]
level: basics
questions: [How do I see which devices trust HTTPS?]
---
# Devices and HTTPS trust

1. Start the backend, choose **Connect** in the header and open **Devices**.
2. Find your device. The list has the iOS simulators and Android emulators that are on, the Android devices on USB, and the browsers of this computer.
3. Copy the address beside it. This is the base URL for that device.
4. Over HTTPS, look at its state: **Trusted**, **Installed, not trusted**, **Not installed** or **Unknown**. Unknown means that the device does not let the app read it, so check on the device.
5. If it is not trusted, choose the button in its row.

The button depends on the device:

- **Install CA** adds the certificate to an iOS simulator. Restart your app on it afterwards.
- **Copy CA to device** puts the file in the Download folder of an Android device. **Open security settings** takes you to where you install it.
- **Trust on this computer…** is for browsers. It asks first and needs your password.

Nothing changes on a device until you choose a button.

Phones and computers that called the backend over Wi-Fi in the last hour show in a second list, with their address, how many requests they sent and the last call. Their state is always Unknown. Scan the QR code under **Phone or tablet on Wi-Fi** to download the certificate.

The **Workspace** shows the same devices, without the ones on Wi-Fi. For each step on a phone, see [Trust HTTPS on a device](./troubleshoot-https-trust.md).
