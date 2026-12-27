---
title: Connect
summary: Choose the API address for your computer, simulator, emulator or phone.
screen: [connect]
keywords: [address, base url, agent, android, ios, emulator, certificate, qr, snippet, cors, framework]
level: basics
---
# Point your app at the backend

1. Start the backend and choose **Connect** in the header, or **Connect your app** in the **Workspace**.
2. Choose **Copy base URL** for an app on this computer. For another device, copy its address from the list on **Your app**.
3. Under **Snippet**, set **Framework** to what your app is made with, and **Runs on** to where it runs. Copy the code into your app.
4. Run your app and open **Traffic**. Its first call is at the top.

Each device has its own address:

- **This computer** and **iOS simulator** use `localhost`.
- **Android emulator** uses `10.0.2.2`, which is this computer as the emulator sees it.
- **Phone on Wi-Fi** uses the network address of this computer. The phone must be on the same Wi-Fi. Scan the QR code to open it.

For a web framework, a line under the snippet says whether CORS allows your dev server, with a button to allow it.

The other tabs: **Devices** shows which devices trust HTTPS, **Share a link** makes a public link, and **AI agents** has the setup for a coding agent. On a team server there are no tabs, and the base URL is its public address.

If HTTPS fails on a device, see [Trust HTTPS on a device](./troubleshoot-https-trust.md). If a phone gets no answer, see [Phone can't reach the computer on Wi-Fi](./troubleshoot-lan-firewall.md).
