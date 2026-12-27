---
title: Share my backend with QA
summary: Let a tester use your backend over Wi-Fi or hand them a copy they can run themselves.
screen: [connect]
keywords: [share, qa, tester, wifi, lan, backup, team, link, recipe]
level: basics
questions: [How do I let a tester use my backend?, How do I give QA a copy of my backend?]
---
# Share my backend with QA

## With a link

The tester can use it from any network.

1. Start the backend and open **Share** from **More**.
2. Choose **Share a link…** beside the backend, pick how long it lives and choose **Share**.
3. Choose **Copy link** and send it. See [Share a backend](./share-a-backend.md).

## On the same Wi-Fi

1. Start the backend and choose **Connect** in the header.
2. Copy the address of **Phone on Wi-Fi** and send it to the tester, or let them scan the QR code.
3. They use it as the API address in the app build they test. Their requests show in **Traffic**.
4. Keep the backend running while they test. If their device gets no answer, see [Phone can't reach the computer on Wi-Fi](./troubleshoot-lan-firewall.md).

## A copy they run themselves

1. Open **Settings > Backup** and choose **Export backup…**. The file holds the definitions, the data and the media.
2. Send them the file. In their app, they choose **Restore into new folder…** in the same section, and start the copy.
3. The file has no secrets and no certificates. Old sign-in tokens stop working in the copy, so testers sign in again.

The folder of a backend has plain files, so you can also commit it to git. The tester opens it with **Open folder** in the **Workspace**.

## On a team server

People with an account there can call the backend at its base URL, which **Connect** shows.
