---
title: Report a crash or an error
summary: What the app shows after a crash, what a report holds, and how to send it. Nothing leaves your computer by itself.
screen: [home]
keywords: [crash, report, bug, error, issue, github, privacy, telemetry, log, stopped]
level: basics
questions: [How do I report a problem?, Does the app send data about me?, What is in a problem report?]
---
# Report a problem

The app sends nothing by itself. It counts nothing and has no telemetry. A report leaves your computer only when you send it.

You can report a problem when:

- The window stops working. A page says so, with **Load the window again**. Your backends keep running.
- An engine stops by itself. A notice in the corner names the backend.
- The app closed badly the last time. The notice is there at the next start.

To send a report:

1. Choose **Report this problem** on the page or the notice.
2. Read the text and change what you want.
3. Choose **Open a new issue**. Your browser opens GitHub with the text filled in. You need a GitHub account, and everyone can read an issue.
4. Send the issue there. Until then, nothing is sent.

A long report does not fit in the address of the page. The app then says so. Choose **Copy the report** and paste it into the issue.

To send nothing, choose **Dismiss**.

## What the report holds

The version of the app, your system and its version, what broke, and the last lines of the engine's log.

Passwords, tokens, header values, request bodies, your home folder and your user name are taken out. No program finds everything, so read the text before you send it.

If a backend stopped, see [Port already in use](./troubleshoot-port-in-use.md) for how to read its log.
