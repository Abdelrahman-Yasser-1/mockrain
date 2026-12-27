---
title: Settings
summary: Change a backend's port, HTTPS, CORS and other settings from one page.
screen: [settings]
keywords: [port, https, certificate, cors, save, backend, oauth, token, session]
level: advanced
---
# Backend settings

1. Open the backend, then choose **Settings** in **More**.
2. Pick a section and change what you need. The bar at the bottom names your changes.
3. Choose **Save** (⌘S or Ctrl+S). It says **Save and restart** when the port, HTTPS or the network changed. **Discard** or Escape puts the saved values back.

The sections:

- **Server and HTTPS** has the port, the certificate, the network and CORS. **Create certificate** also turns HTTPS on. **Trusted on** lists the devices that this computer sees. **Check an origin** says if a page on that origin may call the backend.
- **Responses** has what every route shares. See [Response settings](./reference-settings-responses.md).
- **Sign-in and OAuth** has the OAuth mock, the session mode and how long tokens last.
- **Push and webhooks** has push keys, webhook targets and the capture inbox. Each saves at once with its own button.
- **Automated tests** checks which requests your app sent.
- **Team** shows on a team server, to admins only.
- **Folder trust** is about code in the folder. See [Local backend security](./reference-local-security.md).
- **Backup** has the copy, the types and **Remove…**.

A slow or failing backend is not here. That is **Simulate**, in the bar.

If the port is taken, **Start on this port** starts the backend once on another one. See [Port already in use](./troubleshoot-port-in-use.md).

On a team server, viewers and editors can read every section and change none. **Hide all tips**, below each section, turns the tips off.
