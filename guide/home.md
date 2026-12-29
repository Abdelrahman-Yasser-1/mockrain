---
title: Workspace
summary: Create, open and start a backend, or return to one you already use.
screen: [home]
keywords: [backend, folder, start, port, sample request, export, remove, log]
level: basics
---
# Workspace

Open **Workspace** from **More** to see each backend’s state, address and next step.

1. Choose **New backend**, type a name and choose **Create backend**. Or choose **Open folder** to add a folder that has a `backend.json`. In the web dashboard, folders are on the machine that runs the server.
2. Choose **Start**.
3. Choose **Send a sample request**. The answer shows under the row, with its status and time.
4. Choose **Connect your app** for the addresses, the code and the QR code.

Browser Back and Forward revisit screens and selections. Reload keeps your place when available.

Click a row, or press Enter on its name, to see the routes of the backend. The ⋮ menu has the rest, such as **Traffic**, **Settings**, **Restart**, **Share a link…**, **Copy base URL** and **Remove from list**. Removing a backend leaves its folder and data on disk.

A backend that cannot start shows its error in the row. When its port is taken, **Use port …** starts it on a free one. A backend that stopped by itself says so. Choose **Start again**, or **Show the log** to see its last lines. See [Port already in use](./troubleshoot-port-in-use.md).

**Get started** lists five first tasks and ticks each one when you have done it. **Help** has more, under **More to try**. In the desktop app, **Devices** lists the simulators, emulators and browsers of this computer, and whether they trust HTTPS.
