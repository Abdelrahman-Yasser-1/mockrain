import { expect, it } from 'vitest';

import { failureOf } from './failure';

it.each([
  // The texts of the engine (try-it.ts, hub-backends.ts), of the desktop app (fleet.rs, http.rs) and of browsers.
  ['connect ECONNREFUSED 127.0.0.1:8443', 'stopped', 'The backend is not running'],
  ['Start the backend first.', 'stopped', 'The backend is not running'],
  ['The backend is not running. Press Start first.', 'stopped', 'The backend is not running'],
  ['The backend did not answer in 30 seconds.', 'timeout', 'No response in time'],
  ['The server did not answer in time.', 'timeout', 'No response in time'],
  ['socket hang up', 'closed', 'The backend closed the connection'],
  ['read ECONNRESET', 'closed', 'The backend closed the connection'],
  ['The backend closed the connection before the response was complete.', 'closed', 'The backend closed the connection'],
  ['This backend uses HTTPS but has no CA file yet. Create the certificate in Settings.', 'certificate', 'The certificate is missing'],
  ['self-signed certificate in certificate chain', 'certificate', 'The certificate was not accepted'],
  ['Failed to fetch', 'offline', 'No connection to Mockrain'],
  ['Load failed', 'offline', 'No connection to Mockrain'],
  ['No connection to Mockrain. Check that it still runs, then try again.', 'offline', 'No connection to Mockrain'],
  ['Could not connect to the server. Is it running, and does the certificate match?', 'offline', 'No connection to Mockrain'],
  ['No token was issued: That user is disabled.', 'other', 'The request was not sent'],
  ['That path cannot be tried.', 'other', 'The request was not sent'],
])('T17.W3b: "%s" is the failure %s, in words a person can act on', (error, kind, title) => {
  const failure = failureOf(error);
  expect(failure).toMatchObject({ kind, title });
  expect(failure.text).not.toBe('');
  expect(failure.text).not.toMatch(/ECONN|hang up|fetch/);
});

it('T17.W3b: keeps the reason of a failure that has no words of its own, and says that a closed connection can be on purpose', () => {
  expect(failureOf('That path cannot be tried.').text).toBe('That path cannot be tried.');
  expect(failureOf('socket hang up').text).toContain('Simulate');
});
