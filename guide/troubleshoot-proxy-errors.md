---
title: Proxy errors
summary: Read the 502, 504 and 508 answers the backend gives when the real API behind the proxy fails.
screen: [traffic, settings]
keywords: [proxy, "502", "504", "508", bad gateway, timeout, tls, certificate, upstream, real api]
level: advanced
questions: [Why does the proxy answer 502?]
---
# When the proxy can't reach the real API

When no route answers a request and the proxy is on, the backend calls the real API. If that call fails, your app gets an error from the backend, not from the real API.

1. Open **Traffic** and choose the request.
2. Read `message` in the body of the response. It says what went wrong.
3. Find the status below and fix the cause.

- 502 with "could not get a response": the host refused the connection, could not be found, could not be reached from this computer, or closed the connection. Check `target` in `backend.json`, and that the real API is up.
- 502 with a TLS reason: the certificate of the real API is not trusted. For a server on your own network with a self-signed certificate, set `"acceptAnyCertificate": true` in the proxy. A team server ignores that.
- 502 for a large body: the proxy does not pass on a response larger than 16 MB.
- 504: no answer came in time. Raise `timeoutMs`, which is 30 seconds if you leave it out.
- 508: the target points back at this backend. Use the address of the real API.

On a team server, the proxy calls only public `https:` addresses. Any other target fails with 502 and says why.

A status of 400 or more that the real API itself sent comes back unchanged. To set the proxy up, see [Mock some routes, proxy the rest](./settings-proxy.md).
