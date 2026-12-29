---
title: Delay, network and test mode
summary: Slow every answer down with a delay or a network preset, and turn test mode on or off.
screen: [simulate]
keywords: [simulate, network, delay, latency, slow, 3g, 4g, timeout, throttle, test mode]
level: advanced
questions: [How do I make the backend slow?]
---
# Delay, network and test mode

1. Open **Simulate** in the bar.
2. Choose what you want. It works at once, and the notice has **Undo**.
3. If you type a number, press Enter or leave the field. Escape puts the old one back.

- **Delay**: **No delay**, **250 ms**, **500 ms**, **1500 ms**, **3000 ms** or **Your own**. Your own is the same time for each answer, or a random time between two, up to 60000 ms.
- **Network**: **None**, **Fast Wi-Fi**, **4G**, **Slow 3G**, **Timeout**, **Offline** or **Custom**. The line under the choices says what each one does. Custom has the download and upload speeds that you type, in kbps.
- **Timeout** holds a call, then closes the connection without an answer. It waits 30000 ms, or the time that you type, up to 120000. Custom can have a timeout too.
- **Test mode** is for automated tests: no delay, no speed limit and no faults, a fixed clock, and random values that repeat.

A network can wait by itself. A delay that you choose counts in its place. A route can have its own delay and network, in its **Settings** view under **Speed**, and the delay of a response wins over all.

One call can turn test mode on with the header `x-mockrain-test-mode: 1`. Add `x-mockrain-test-delays: 1` to keep the delays. The `serve` command has `--test-mode`.

Step by step: [Test offline and slow networks](./recipe-offline-slow.md).
