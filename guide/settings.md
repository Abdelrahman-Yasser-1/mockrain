---
title: Settings
summary: Change a backend's port, HTTPS, CORS and other settings from one page.
screen: [settings]
keywords: [port, https, certificate, cors, save, backend, oauth, token, session]
level: advanced
---
# Backend settings

Settings is one page per backend, with a list of sections. Team shows on a team server, to admins only; its changes save at once.

Server and HTTPS holds the port, HTTPS, CORS and the certificate. A save bar names your changes. Save writes them together, and restarts when the port or HTTPS changed. ⌘S or Ctrl+S saves; Discard or Escape puts the saved values back. Unsaved changes wait while you're elsewhere. Responses and Sign-in and OAuth use the same bar. A slow, failing or offline backend is not here: that is Simulate, in the bar.

Sign-in and OAuth holds the OAuth mock, its clients and addresses, the session mode and the token lifetimes. Push and webhooks holds push keys, webhook targets and the capture inbox; keys and targets hold secrets, so each saves at once with its own button.

Create certificate also turns HTTPS on. Trusted on lists the devices this computer sees, with an install button for each.

Check an origin says whether a page on that origin may call the backend. An origin ending in `:*` covers any port. If the port is taken, Start on this port starts the backend once on another one, so you can save it.

Viewers and editors on a team server can read every section and change none, and a line at the top says why. Automated tests stays on for everyone. Hide all tips, at each section's foot, turns tips off.

See Local backend security.
