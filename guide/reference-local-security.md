---
title: Local backend security
summary: Control handler trust, network binding and public API keys.
screen: [settings, endpoints]
keywords: [trust, handler, network, access key, basePath, security]
level: advanced
---
# Local backend security

## Handler code

A route that runs code can do what you can do on this computer, so the desktop app asks first.

1. Read the files in the `handlers` folder of the backend.
2. Choose **Trust folder** in the bar above its places. **Settings > Folder trust** has it too, with **Stop trusting**.

Until then those routes say "Blocked" and get 503, and the other routes work. An AI agent cannot write handler code either. Trust belongs to the real path of the folder, and is kept in `~/.mockrain/trusted-folders.json`, outside the backend. `create` trusts the folder that it makes. `serve` runs handlers without asking, unless you add `--require-trust`.

## Your network

**Listen on your network**, in **Settings > Server and HTTPS**, lets other devices reach the backend. In `backend.json` it is `listenOnNetwork`. Without it, the backend listens on your network. Saving a change restarts it. New backends from the Mobile app and Shop API demo presets listen on the network, and the others on this computer only.

## An access key

1. In the same section, set **Public API access** to **Key** and choose **Save**.
2. Copy the key into your app, in the `x-mockrain-access-key` header. The code in **Connect** has it.

**Rotate** makes a new key and stops the old one at once. The key is in `.data/access-key`, which only you can read. A sign-in of an app user is still needed where a route asks for it.
