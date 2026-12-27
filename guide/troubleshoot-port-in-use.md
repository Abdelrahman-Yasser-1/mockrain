---
title: Port already in use
summary: Start a backend again when its port is taken, or after it stopped by itself.
screen: [home, settings]
keywords: [port, start, error, backend, crash, stopped, log]
level: basics
questions: [How do I fix a port that is in use?]
---
# When a backend could not start

**Could not start** means that the backend was never ready. Read the error in its row in the Workspace. A port that another program uses is one possible cause.

1. In the Workspace, choose Use port to start the backend on a free port. Or stop the other program, and choose Start.
2. To keep another port, choose Change port in the bar above a place of the backend. Settings says which port is taken and suggests the next one.
3. Choose Start on this port to start the backend there once. Then choose Keep port and save it, so the next start uses it too.
4. Change the address in your app.

For a backend that runs, open Settings, change Port in Server and HTTPS, and choose Save and restart.

**Stopped by itself** means that the backend ran and then ended, for example because of an error in your handler code. Choose Show the log in its row. The newest line is at the top. Fix the cause, then choose Start again. The desktop app shows this.

A new backend never starts on a taken port. When the port is used by another program or backend, `create` takes the next free one and says so. In the terminal, a start that fails on a busy port names a free port to try, in `--port` form.
