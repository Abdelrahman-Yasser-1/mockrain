---
title: Connect
summary: Choose the API address for your computer, simulator, emulator or phone.
screen: [connect]
keywords: [address, base url, agent, android, ios, emulator, certificate, qr, snippet, cors, framework]
level: basics
---
# Point your app at the backend

Choose Connect in the header, or Connect your app in the Workspace. The base URL of a running backend is at the top. Copy base URL copies it, for an app on this computer. Put it in your app's configuration.

Your app lists the address for each kind of device, then the snippet, then the QR codes.

This computer and the iOS simulator use `localhost`. The Android emulator uses `10.0.2.2`, which reaches the host computer from the emulator. Phone on Wi-Fi uses this computer's network address. Your phone must be on the same Wi-Fi network and able to reach that address and port.

Under Snippet, pick your framework and where the app runs to copy ready setup code. For a web framework it also shows whether CORS allows your dev server, with a button to allow it.

A phone address comes with a QR code. Over HTTPS a second one downloads the CA for the phone.

The other tabs: Devices shows which devices trust HTTPS, Share a link makes a public link, and AI agents has the setup for Claude Code, Codex or Cursor. On a team server there are no tabs, and the base URL is its public address.

If HTTPS fails on a device, open Settings, Server and HTTPS. Its separate phone QR code downloads the public certificate. Creating a certificate on the computer does not automatically make a simulator, emulator or phone trust it.
