---
title: "ADR-026: A signed Mac app"
description: "The Mac app opens like any other app, once the owner has an Apple Developer account"
---

- **Status:** accepted · 2026-12-28
- **Task:** T17.K5

## Context

[ADR-025](025-unsigned-releases.md) left signing for after 1.0. The first beta showed what that costs: the owner
downloaded the app, and macOS offered "Move to Trash". A person must be able to open Mockrain like any other app.

macOS opens a download from a browser without this warning only when Apple knows who made it and has checked it (notarization).
There is no free way for that file. A checksum, Homebrew or another kind of package does not change it.

The free way around it is the command in [ADR-025](025-unsigned-releases.md), and it is the one in use: the owner wants a free
solution. This decision prepares the paid one for later. Nothing waits for it.

## Decision

**The release build signs the Mac app and has Apple check it**, as soon as its environment `release` has five secrets. Without them
it builds as before, with a seal only, so a copy of the project needs no account.

**The strict mode is always on.** Apple asks for the hardened runtime. Node needs one permission in it, `allow-jit`,
because it writes machine code while it runs. Tried on the first beta: without it the engine does not start, with it alone
every check of the engine passes. A build without an account uses the same mode, so a fault shows before a release.

**A release that should be signed and is not, stops.** `check-installer.mjs --signed` looks at the maker, the time, the
answer of Apple in the app and in the `.dmg`, and asks macOS whether it would open the app.

**The certificate is one for a person or a team that owns Mockrain**, never the one of an employer: macOS shows that name.

## Consequences

- An Apple Developer account costs money every year. When it ends, signed versions still open, and new ones cannot be made.
- The repository holds a key worth stealing. GitHub gives it to `main` and to version tags only. The programs are compiled
  before, in a step without it, because that runs code of many packages.
- Two risks stay. A package that turns bad could wait on the same computer for the next step; versions are pinned, and a second
  computer for signing would double the wait for a Mac. And whoever can push a tag can reach the key. Today that is the owner
  only. Before anybody else can push, add a reviewer to the environment and a rule for `v*` tags.
- A release waits for Apple, usually a few minutes.
- macOS keeps permissions after an update, because every version has the same maker.
- Windows still warns. A certificate for it is another decision.

## Alternatives

- **Only explain it better.** The person must still change a setting of the system.
- **A command that takes the mark off the download.** It teaches people to go around the protection of their computer.
- **The Mac App Store.** Its rules lock an app in, and Mockrain starts servers and reads folders that a person chooses.
