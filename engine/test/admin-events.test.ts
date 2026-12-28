import { once } from 'node:events';
import { createServer, get, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setImmediate as nextTurn } from 'node:timers/promises';

import { afterEach, describe, expect, it } from 'vitest';

import { serve, stopAll } from './helpers.ts';

const cleanups: (() => void)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  await stopAll();
});

/** Opens the log of a backend without reading it, as a window does that is busy with something else. */
async function openLog() {
  const { backend } = await serve({ name: 'log', endpoints: [] });
  const answers: ServerResponse[] = [];
  const errors: Error[] = [];
  const server = createServer((req, res) => {
    answers.push(res);
    // Without a listener this error stops the process.
    res.on('error', (error) => errors.push(error));
    void backend.handleAdmin(req, res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const request = get({ host: '127.0.0.1', port: (server.address() as AddressInfo).port, path: '/__admin/events' });
  cleanups.push(() => { request.destroy(); server.closeAllConnections(); server.close(); });
  const [reader] = (await once(request, 'response')) as [IncomingMessage];
  reader.pause();
  const [log] = answers;
  if (log === undefined) throw new Error('The log did not open.');
  const requests = backend.engine.requests;
  const call = () => requests.record({ method: 'GET', url: '/big', status: 200, ms: 1, reqHeaders: {}, reqBody: undefined, resBody: 'x'.repeat(30_000) });
  return { log, reader, errors, call };
}

describe('T17.K3 the log of a backend, with a reader that is too slow', () => {
  it('K3-AC-2: ends for that reader, and the calls after it do not stop the backend', async () => {
    const { log, reader, errors, call } = await openLog();
    for (let sent = 0; !log.writableEnded; sent += 1) {
      if (sent > 5000) throw new Error('The log never ended.');
      call();
      // Calls of one turn would leave as one piece, and real ones do not come like that.
      await nextTurn();
    }
    // The reader goes on, so what waits gets shorter while the answer is not closed yet.
    reader.resume();
    while (!log.closed) {
      call();
      await nextTurn();
    }
    expect(errors).toEqual([]);
  });
});
