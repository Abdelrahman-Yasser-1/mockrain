---
title: Port already in use
summary: Start a backend again when its port is taken, or after it stopped by itself.
screen: [home, settings]
keywords: [port, start, error, backend, crash, stopped, log]
level: basics
questions: [How do I fix a port that is in use?]
---
# When a backend could not start

"Could not start" means that the backend was never ready. Read the error in its row in the **Workspace**. Often another program uses its port.

1. Choose **Use port …** to start the backend on a free port. Or stop the other program, and choose **Start**.
2. Change the address in your app.

To keep another port:

1. Choose **Change port** in the bar above a place of the backend. Settings says which port is taken and suggests the next one.
2. Choose **Start on this port** to start the backend there once.
3. Choose **Keep port …**, then **Save and restart** or **Save**, so that the next start uses it too.

For a backend that runs, open **Settings > Server and HTTPS**, change **Port** and choose **Save and restart**.

"Stopped by itself" means that the backend ran and then ended, for example because of an error in your handler code. The desktop app shows this.

1. Choose **Show the log** in its row. The newest line is at the top.
2. Fix the cause.
3. Choose **Start again**.

A new backend never starts on a taken port. When another program or backend uses the port, `create` takes the next free one and says so. In the terminal, a start that fails on a busy port names a free one to try with `--port`.

If the app itself broke, see [Report a crash or an error](./report-a-problem.md).
