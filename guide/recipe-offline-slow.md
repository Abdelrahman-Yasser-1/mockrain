---
title: Test offline and slow networks
summary: Make the backend slow, flaky or unreachable to see how your app copes.
screen: [simulate]
keywords: [simulate, offline, slow, network, latency, delay, faults, failure, timeout, 3g, recipe]
level: testing
questions: [How do I test my app offline?, How do I simulate a slow network?]
---
# Test offline and slow networks

Open Simulate in the bar. The backend must be running. Every change works at once, and its notice has Undo.

1. To make each answer slow, choose 250 ms, 1500 ms or 3000 ms under Delay, or Your own.
2. Under Check the effect, choose Open Routes and send a route, or use your app and choose View Traffic. The time of each call is there.
3. For a slow connection, open Network and choose a preset such as Slow 3G.
4. For no connection, choose Offline there. Each connection closes at once. Choose None to come back online.
5. For a flaky backend, open Faults. Type how many percent of calls fail and with which status, or how many connections drop, and press Enter.
6. Watch the loading, retry and error states of your app.

Turn everything off, at the top, ends all of it. While anything is simulated, the header says what, in every place, and the status bar shows the delay.

For one route only, open it in Routes, choose Settings, then use Speed and Faults.

Offline here only closes connections to this backend. The network of your device keeps working.

In test mode, a call gets faults only when it sends `x-mockrain-test-faults: 1`. To slow one call, send the header `x-mockrain-scenario: slow`, which waits 3 seconds.
