---
title: Install the app and open it the first time
summary: What macOS, Windows and Linux show for an app that is not signed, what to press, and how to check the file.
screen: [home]
keywords: [install, download, dmg, appimage, deb, setup, gatekeeper, smartscreen, unsigned, checksum, sha256, fuse]
level: basics
questions: [How do I open the app when macOS blocks it?, Why does Windows say it protected my PC?, How do I check the file I downloaded?]
---
# Install the app

Download the file for your system from Releases on the project's GitHub page.

Your system will warn you. A signature costs money every year, so there is none before version 1.0 is out.

## Check the file first

Open a terminal in the download folder and type the command with your file's name:

- macOS: `shasum -a 256 FILE`
- Windows PowerShell: `Get-FileHash FILE`
- Linux: `sha256sum FILE`

The result must match the file's line in `SHA256SUMS.txt`, on the same page. Capital letters do not matter. If it differs, delete the file.

## macOS

Choose `aarch64` for Apple silicon, `x64` for Intel. Drag the app to Applications and open it. When macOS says it was not opened, press Done. Open System Settings, then Privacy & Security, scroll down and press Open Anyway. Confirm once more.

## Windows

Open the setup file. At "Windows protected your PC", press More info, then Run anyway. If there is no such button, Smart App Control or your company blocks unsigned apps. Use `npx mockrain` there.

## Linux

On Ubuntu and Debian, type `sudo apt install ./FILE.deb`.

Elsewhere use the AppImage: type `chmod +x FILE.AppImage`, then `./FILE.AppImage`. If it asks for FUSE, install `libfuse2` (`libfuse2t64` from Ubuntu 24.04) and try again.
