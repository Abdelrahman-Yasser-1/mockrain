---
title: Phone can't reach the computer on Wi-Fi
summary: Check the network, the address, the firewall and client isolation when a phone gets no answer.
screen: [connect]
keywords: [phone, wifi, lan, firewall, network, timeout, isolation, vpn, address]
level: basics
questions: [Why can't my phone reach the backend on Wi-Fi?]
---
# When a phone on Wi-Fi gets no answer

First test the address:

1. Start the backend, choose **Connect** in the header and find **Phone on Wi-Fi**.
2. Open that address in the browser of the phone, or scan the QR code.
3. If the page loads, or shows a certificate warning, the network is fine and the cause is in the app. If not, go on below.

Check these in order:

1. The phone and the computer are on the same Wi-Fi. A phone on mobile data or a guest network cannot see the computer.
2. The backend listens on your network. If **Connect** says that it listens on this computer only, turn on **Listen on your network** in **Settings > Server and HTTPS** and choose **Save and restart**.
3. The address is the right one. With a VPN, a cable and Wi-Fi together, **Connect** can show the address of another network. Compare it with the Wi-Fi address in the network settings of your computer.
4. The firewall of your computer lets the port of the backend through. Allow the app or the port, then try again.
5. The router lets devices talk to each other. Many guest, office and hotel networks do not. Use another network or the hotspot of a phone.

Over HTTPS, the certificate covers the address that the computer had when you made it. After the address changes, choose **Remake certificate** in **Settings > Server and HTTPS**. See [Trust HTTPS on a device](./troubleshoot-https-trust.md).
