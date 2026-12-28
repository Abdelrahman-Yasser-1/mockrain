---
title: Install the app and open it the first time
summary: What macOS, Windows and Linux show for an app that is not signed, what to press, and how to check the file.
screen: [home]
keywords: [install, download, homebrew, brew, dmg, appimage, deb, setup, gatekeeper, smartscreen, unsigned, checksum, sha256, fuse]
level: basics
questions: [How do I open the app when macOS blocks it?, Why does Windows say it protected my PC?, How do I check the file I downloaded?]
---
# Install the app

Download the file for your system from the releases on the project's GitHub page.

Your system will warn you. A signature costs money every year, so there is none yet.

## Check the file first

Open a terminal in the download folder and type the command with the name of your file:

- macOS: `shasum -a 256 FILE`
- Windows, in PowerShell: `Get-FileHash FILE`
- Linux: `sha256sum FILE`

The result must match the line of the file in `SHA256SUMS.txt`, on the same page. Capital letters do not matter. If it differs, delete the file.

## macOS

With Homebrew, type `brew install --cask abdelrahman-yasser-1/tap/mockrain`, then do step 3. Later, `brew upgrade --cask mockrain` gets the next version.

Without it:

1. Take `aarch64` for Apple silicon, `x64` for Intel.
2. Drag the app to your applications and open it. When macOS says it was not opened, press "Done".
3. Open "System Settings", then "Privacy & Security". Scroll down, press "Open Anyway" and confirm.

## Windows

1. Open the setup file.
2. At "Windows protected your PC", press "More info", then "Run anyway".

Without that button, Smart App Control or your company blocks unsigned apps. Use `npx mockrain` there.

## Linux

On Ubuntu and Debian, type `sudo apt install ./FILE.deb`.

Elsewhere use the AppImage: type `chmod +x FILE.AppImage`, then `./FILE.AppImage`. If it asks for FUSE, install `libfuse2` (`libfuse2t64` from Ubuntu 24.04) and try again.

## Then

Open the app and make your first backend in the [Workspace](./home.md).
