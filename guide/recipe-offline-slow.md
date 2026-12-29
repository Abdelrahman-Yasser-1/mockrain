---
title: Test offline and slow networks
summary: Make the backend slow, flaky or unreachable to see how your app copes.
screen: [simulate]
keywords: [simulate, offline, slow, network, latency, delay, faults, failure, timeout, 3g, recipe]
level: testing
questions: [How do I test my app offline?, How do I simulate a slow network?]
---
# Test offline and slow networks

Start the backend and open **Simulate** in the bar. The presets match the **Normal** control above the page. A change works at once, and its notice has **Undo**.

1. To make each answer slow, choose **250 ms**, **500 ms**, **1500 ms** or **3000 ms** under **Delay**, or **Your own**.
2. Under **Check the effect**, choose **Open Routes** and send a call, or use your app and choose **View Traffic**. Both show the time of each call.
3. For a slow connection, open **Network** and choose **Slow 3G**.
4. For no connection, choose **Offline** there. Each connection closes at once. Choose **None** to go back.
5. For a backend that fails sometimes, open **Faults**. Under **Errors**, type how many percent of calls fail and with which status, or how many connections drop. Press Enter.
6. Look at the loading, retry and error states of your app.
7. Choose **Turn everything off**, at the top, when you are done.

While anything is simulated, the header says what, in every place.

For one route only, open it in **Routes**, choose **Settings**, and use **Speed** and **Faults**.

Offline closes the connections to this backend only. The network of your device keeps working.

In test mode, a call gets faults only when it sends `x-mockrain-test-faults: 1`. To slow one call, send `x-mockrain-scenario: slow`, which waits 3 seconds.

For what each choice does, see [Delay, network and test mode](./reference-settings-network.md) and [Faults, CORS and sessions](./reference-settings-faults.md).
