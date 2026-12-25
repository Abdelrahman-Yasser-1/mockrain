import { writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { crudEndpoints } from '../src/folder.ts';
import type { BackendInput } from '../src/schema.ts';
import type { RequestEntry, RunnerHistoryRow } from '../src/shared/admin-api.ts';

import { serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const definition: BackendInput = {
  name: 'sends',
  auth: { seedUsers: [{ username: 'mona', password: 'mona-pass', email: 'mona@example.com' }] },
  collections: [{ name: 'todos', fields: [{ name: 'title', type: 'string', required: true }] }],
  endpoints: [
    ...(crudEndpoints('todos', { basePath: '/todos' }) as NonNullable<BackendInput['endpoints']>),
    { id: 'login', type: 'auth', action: 'login', method: 'POST', path: '/login' },
    { id: 'me', type: 'auth', action: 'me', method: 'GET', path: '/me' },
    { id: 'job', type: 'static', method: 'GET', path: '/job', body: { state: 'normal' }, scenarios: { done: { body: { state: 'done' } } } },
  ],
};

type Admin = <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => Promise<{ status: number; json: T }>;

async function open(options: Parameters<typeof serve>[1] = {}) {
  const { backend, dir, url } = await serve(definition, options);
  const admin: Admin = async <T,>(method: string, path: string, body?: unknown) => {
    const response = await fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin${path}`, {
      method,
      headers: { authorization: `Bearer ${backend.admin.token}`, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, json: (await response.json()) as T };
  };
  const history = async (query = ''): Promise<RunnerHistoryRow[]> => (await admin<RunnerHistoryRow[]>('GET', `/runner/history${query}`)).json;
  const traffic = async (): Promise<RequestEntry[]> => (await admin<RequestEntry[]>('GET', '/requests')).json;
  const send = (path: string, more: Record<string, unknown> = {}) => admin('POST', '/runner/send', { request: { method: 'GET', url: `{{baseUrl}}${path}`, headers: [] }, environment: 'Local', ...more });
  return { admin, dir, history, traffic, send, url };
}

describe('T17.N5 the history over the admin API', () => {
  it('N5-AC-2: a history file from before opens, and its entries count as `request`', async () => {
    const { dir, history } = await open();
    writeFileSync(join(dir, '.data', 'runner-history.json'), JSON.stringify([{ at: '2026-12-01T10:00:00.000Z', request: { method: 'GET', url: '/old', headers: [] }, status: 200 }]));
    expect(await history()).toMatchObject([{ source: 'request', request: { url: '/old' }, status: 200 }]);
    expect(await history('?source=request')).toHaveLength(1);
    expect(await history('?source=route')).toEqual([]);
  });

  it('removes one entry and clears the rest, and Traffic keeps every call', async () => {
    const { admin, history, traffic, send } = await open();
    await send('/todos');
    await send('/job');
    const [job, todos] = await history();
    expect(job).toMatchObject({ source: 'request', status: 200, environment: 'Local', request: { url: '{{baseUrl}}/job' } });
    expect((await admin('DELETE', `/runner/history/${String(todos?.id)}`)).status).toBe(200);
    expect((await history()).map((entry) => entry.id)).toEqual([job?.id]);
    expect((await admin('DELETE', `/runner/history/${String(todos?.id)}`)).status).toBe(404);
    expect((await admin('DELETE', '/runner/history?source=route')).status).toBe(200);
    expect(await history()).toHaveLength(1);
    expect((await admin('DELETE', '/runner/history')).status).toBe(200);
    expect(await history()).toEqual([]);
    expect(await traffic()).toHaveLength(2);
  });

  it('refuses a source it does not know, and clears nothing then', async () => {
    const { admin, history, send } = await open();
    await send('/job');
    for (const method of ['GET', 'DELETE']) {
      const refused = await admin(method, '/runner/history?source=requests');
      expect(refused.status).toBe(400);
      expect(refused.json.detail).toBe('source is request, route or draft.');
    }
    expect(await history()).toHaveLength(1);
  });
});

describe('T17.N5 the name of the response', () => {
  it('names the scenario that answered, and nothing for the normal response', async () => {
    const { admin, history, send } = await open();
    await send('/job');
    await send('/job', { request: { method: 'GET', url: '{{baseUrl}}/job', headers: [{ name: 'x-mockrain-scenario', value: 'done' }] } });
    await admin('PUT', '/scenarios/job', { name: 'serverError' });
    await send('/job');
    expect((await history()).map((entry) => [entry.status, entry.response])).toEqual([[500, 'serverError'], [200, 'done'], [200, undefined]]);
  });

  it('gives every send its own name when several run at once', async () => {
    const { history, send } = await open();
    const one = (name: string) => send('/job', { request: { method: 'GET', url: `{{baseUrl}}/job?as=${name}`, headers: name === 'normal' ? [] : [{ name: 'x-mockrain-scenario', value: name }] } });
    await Promise.all(['done', 'normal', 'notFound', 'forbidden', 'normal', 'done'].map(one));
    for (const entry of await history()) expect(entry.request.url).toBe(`{{baseUrl}}/job?as=${entry.response ?? 'normal'}`);
  });

  it('shows no trace of it in Traffic, and sends none to another server, also after a redirect', async () => {
    const seen: IncomingHttpHeaders[] = [];
    const other = createServer((req, res) => {
      seen.push(req.headers);
      res.end('ok');
    });
    await new Promise<void>((done) => other.listen(0, '127.0.0.1', done));
    try {
      const away = `http://127.0.0.1:${String((other.address() as AddressInfo).port)}/`;
      const { admin, history, send, traffic } = await open();
      await admin('POST', '/endpoints', { id: 'away', type: 'static', method: 'GET', path: '/away', body: {}, scenarios: { moved: { status: 302, headers: { location: away } } } });
      await send('/away', { request: { method: 'GET', url: '{{baseUrl}}/away', headers: [{ name: 'x-mockrain-scenario', value: 'moved' }] } });
      await send('', { request: { method: 'GET', url: away, headers: [] } });
      expect(seen).toHaveLength(2);
      for (const headers of [...seen, ...(await traffic()).map((entry) => entry.req.headers)]) expect(JSON.stringify(headers)).not.toMatch(/own-send/);
      // The last response came from the other server, so no scenario of this backend is named.
      expect((await history()).map((entry) => [entry.status, entry.response])).toEqual([[200, undefined], [200, undefined]]);
    } finally {
      other.closeAllConnections();
      other.close();
    }
  });
});
