---
title: "ADR-025: Releases without paid signing"
description: "Installers are not signed until after 1.0, checksums say what they can, and only a person sends a report"
---

- **Status:** accepted · 2026-12-26. [ADR-026](026-signed-mac-app.md) replaces it for macOS
  once there is an Apple Developer account
- **Task:** T17.K2

## Context

The app runs on macOS, Windows and Linux, and people need a file they can install. macOS and Windows warn about an app
whose maker they cannot check. To stop the warning on macOS takes a paid Apple Developer account and notarization; on
Windows it takes a code signing certificate from a paid service. Both cost money every year and put a secret key into the
build. The app has no release yet, and nobody knows how many people will use the desktop app.

## Decision

**No paid signing until after 1.0.** `release-builds.yml` builds a `.dmg` for each Mac processor, a setup file for
Windows, and an `.AppImage` and a `.deb` for Linux. It needs no secret. For a version tag it makes a draft release, and a
person publishes it.

**The Mac app is sealed, but not signed by anyone.** It has an ad-hoc signature (`signingIdentity: "-"`). Without one,
macOS calls a downloaded app damaged and shows no way to open it. The hardened runtime is off: it is only needed for
notarization, and Node inside the engine does not run under it without more permissions.

**The guide says what to press.** One page, "Install the app and open it the first time", has the steps for each system
and says why the warning is there.

**One command installs the Mac app without a warning** (added on 2026-12-28, after the first beta stopped the owner). macOS warns
only about a file that carries the mark of a download. Browsers and Homebrew set it, `curl` does not. The script
`docs-site/public/install.sh` gets the release from GitHub, compares its sum, and puts the app in the applications. It is
free, but it does not help a person who opens the `.dmg`.

**Each release has a `SHA256SUMS.txt`.** The page tells people to compare before they open the file.

**A report is sent only by the person.** A crash is written to a file on the computer. The next start shows it, with the
exact text of a report. The person can change it, copy it, or open a new issue in the browser. There is no telemetry and
no server that gets reports.

## Consequences

- A person sees a warning at the first start, and must change a setting on macOS. Some will stop there.
- A computer that a company manages, and Windows with Smart App Control, can block the app fully. `npx` and Docker still
  work there.
- Nobody but GitHub says who made the file. A checksum proves that the file arrived whole and is the one on the release
  page. It does not prove who built it: a person who can change the release can change the sums too.
- macOS sees each version as another app, so it can ask again for permissions after an update.
- Auto-update (T17.K1) needs its own key. That key is free and has nothing to do with this decision.
- We learn about a crash only when a person tells us. Faults that nobody reports stay unknown.
- A report goes to a public page. The app takes out secrets, headers, bodies and names, but no program finds everything,
  so the person reads the text first.

## Alternatives

- **Sign now.** It costs money each year before there are users, and the build would hold a key worth stealing.
- **No seal on the Mac app.** One setting less, but the app cannot be opened without a command in a terminal.
- **Only `npx` and Docker.** No warnings, but it leaves out people who do not use a terminal.
- **A crash service such as Sentry.** We would see every crash, but it sends data by itself, and a fake backend holds
  request bodies and tokens of apps in development.
- **An `.msi` for Windows as well.** It needs an administrator, and the setup file does not. Two files for one system
  also make people choose.
