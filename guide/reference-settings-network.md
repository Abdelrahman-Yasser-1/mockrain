---
title: Delay, network and test mode
summary: Slow every answer down with a delay or a network preset, and turn test mode on or off.
screen: [simulate]
keywords: [simulate, network, delay, latency, slow, 3g, 4g, timeout, throttle, test mode]
level: advanced
questions: [How do I make the backend slow?]
---
# Delay, network and test mode

These are in Simulate. A choice works at once. A number that you type works when you press Enter or leave the field, and Escape puts the old one back.

- **Delay**: No delay, 250 ms, 1500 ms, 3000 ms or Your own. Your own is the same time for each answer, or a random time between two, up to 60000 ms.
- **Network**: None, Fast Wi-Fi, 4G, Slow 3G, Timeout, Offline or Custom. The line under the choices says what each one does. Custom has the download and upload speeds that you type, in kbps.
- **Timeout** holds a call, then closes the connection without an answer. It waits 30000 ms, or the time that you type, up to 120000. Custom can have a timeout too.
- **Test mode** is for automated tests: no delay, no speed limit and no faults, a fixed clock, and random values that repeat.

A preset waits by itself. A delay that you choose counts in its place. A route can have its own delay and network, in its Settings under Speed, and the delay of a response wins over all.

One call can turn test mode on with the header `x-mockrain-test-mode: 1`. Add `x-mockrain-test-delays: 1` to keep the delays. The `serve` command has `--test-mode`.
