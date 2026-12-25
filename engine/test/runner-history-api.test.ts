import { writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { crudEndpoints } from '../src/folder.ts';
import type { BackendInput } from '../src/schema.ts';
import type { RequestEntry, RunnerHistoryRow } from '../src/shared/admin-api.ts';

import { tryAuditBody } from '../src/try-it.ts';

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

async function open(options: Parameters<typeof serve>[1] = {}, more: Partial<BackendInput> = {}) {
  const { backend, dir, url } = await serve({ ...definition, ...more }, options);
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

describe('T17.N5 sends from a route, and draft tests', () => {
  /** What the app does for "Test response": it leaves the draft with the engine, then sends the route's example with its token. */
  const draftTest = async (admin: Admin, scenario: unknown, headers: Record<string, string>, more: Record<string, unknown> = {}) => {
    const { json } = await admin<{ token: string; header: string }>('POST', '/drafts', { endpointId: 'job', scenario, ...more });
    return { [json.header]: json.token, ...headers };
  };

  it('N5-AC-1: a request, a send from a route and a draft test are three entries with their sources', async () => {
    const { admin, history, send, traffic } = await open();
    await send('/todos');
    const sent = await admin('POST', '/try', { method: 'GET', path: '/job?page=2', headers: [['accept', 'application/json'], ['x-mockrain-scenario', 'done']] });
    expect(sent.json).toEqual({ status: 200, body: '{"state":"done"}', ms: expect.any(Number) as number, contentType: expect.stringContaining('application/json') as string });
    const draft = await draftTest(admin, { status: 409, body: { state: 'conflict' } }, {}, { name: 'conflict' });
    const tested = await admin('POST', '/try', { method: 'GET', path: '/job', headers: Object.entries(draft) });
    expect(tested.json).toMatchObject({ status: 409 });
    const entries = await history();
    expect(entries.map((entry) => [entry.source, entry.status, entry.response, entry.request.url])).toEqual([
      ['draft', 409, 'conflict', '{{baseUrl}}/job'],
      ['route', 200, 'done', '{{baseUrl}}/job?page=2'],
      ['request', 200, undefined, '{{baseUrl}}/todos'],
    ]);
    for (const entry of entries) expect(entry).toMatchObject({ environment: 'Local', totalMs: expect.any(Number) as number, size: expect.any(Number) as number });
    // One call of the app is one row of Traffic, as before.
    expect(await traffic()).toHaveLength(3);
  });

  it('keeps no token of a route send: the signed-in user stays as a variable, any other value is hidden', async () => {
    const { admin, history } = await open();
    const login = await admin<{ body: string }>('POST', '/try', { method: 'POST', path: '/login', headers: [['content-type', 'application/json']], body: '{"username":"mona","password":"mona-pass"}' });
    const { accessToken } = JSON.parse(login.json.body) as { accessToken: string };
    expect((await admin('POST', '/try', { method: 'GET', path: '/me', headers: [['authorization', `Bearer ${accessToken}`]] })).json).toMatchObject({ status: 200 });
    expect((await admin('POST', '/try', { method: 'GET', path: '/me?access_token=secret-1', headers: [['authorization', 'Bearer wrong-token']] })).json).toMatchObject({ status: 401 });
    const [wrong, me, first] = await history();
    expect(me?.request.headers).toEqual([{ name: 'authorization', value: 'Bearer {{$appUser:mona}}' }]);
    expect(wrong?.request.headers).toEqual([{ name: 'authorization', value: '[REDACTED]' }]);
    expect(JSON.stringify([wrong, me, first])).not.toMatch(/wrong-token|secret-1/);
    expect(JSON.stringify([wrong, me, first])).not.toContain(accessToken);
    // Restored in Requests, the entry works again as the same person.
    expect((await admin('POST', '/runner/send', { request: me?.request, environment: 'Local' })).json).toMatchObject({ status: 200 });
    // A login from a route does not change the token of Requests, as before.
    expect((await admin<{ environments: { variables: { name: string }[] }[] }>('GET', '/runner/environments')).json.environments[0]?.variables.map((variable) => variable.name)).toEqual(['baseUrl']);
  });

  it('keeps a send that got no response, with the reason', async () => {
    // Closed before the response, and closed in the middle of it.
    for (const faults of [{ offline: true }, { dropRate: 1 }]) {
      const { admin, history } = await open({}, { faults });
      const failed = await admin('POST', '/try', { method: 'GET', path: '/job', headers: [] });
      expect(failed.status).toBe(502);
      const entries = await history();
      expect(entries).toMatchObject([{ source: 'route', error: failed.json.detail }]);
      expect(entries[0]?.status).toBeUndefined();
    }
  });

  it('sends only to ordinary paths of the public API, and keeps nothing of a refused one', async () => {
    const { admin, history } = await open();
    for (const path of ['/__admin/definition', '/../x', '//evil.test/x', 'job']) expect((await admin('POST', '/try', { method: 'GET', path })).status, path).toBe(400);
    expect((await admin('POST', '/try', { method: 'TRACE', path: '/job' })).status).toBe(400);
    expect(await history()).toEqual([]);
  });

  it('leaves headers and body out of the audit of a team server', () => {
    const audited = tryAuditBody({ method: 'POST', path: '/login?token=secret-1', headers: [['authorization', 'Bearer secret-2']], body: '{"password":"secret-3"}' });
    expect(audited).toEqual({ method: 'POST', path: '/login?token=%5BREDACTED%5D' });
    expect(tryAuditBody('no object')).toEqual({});
  });

  it('keeps nothing on a team server', async () => {
    const { admin, history } = await open({ mounted: { prefix: '/b/sends' } });
    expect((await admin('POST', '/try', { method: 'GET', path: '/job' })).json).toMatchObject({ status: 200, body: '{"state":"normal"}' });
    expect(await history()).toEqual([]);
  });

  it('keeps a draft test that reaches the public port directly, as the desktop app sends it, and only once', async () => {
    const { admin, history, url } = await open();
    const headers = await draftTest(admin, { status: 409, body: { state: 'conflict' } }, { 'content-type': 'application/json' }, { name: 'conflict' });
    expect((await fetch(`${url}/job?x=1`, { headers })).status).toBe(409);
    const entries = await history();
    expect(entries).toMatchObject([{ source: 'draft', environment: 'Local', status: 409, response: 'conflict', size: 20, request: { method: 'GET', url: '{{baseUrl}}/job?x=1' } }]);
    // The token of the draft works for ten minutes, so it is not kept.
    expect(JSON.stringify(entries)).not.toContain(headers['x-mockrain-draft']);
    // Any other call to the public port is the app's own, not a send from here.
    await fetch(`${url}/job`);
    await fetch(`${url}/job`, { headers: { 'x-mockrain-draft': 'unknown' } });
    expect(await history()).toHaveLength(1);
  });

  it('names a draft that is still equal to a saved response, and leaves the name out for a changed one', async () => {
    const { admin, history, url } = await open();
    await fetch(`${url}/job`, { headers: await draftTest(admin, { body: { state: 'done' } }, {}) });
    await fetch(`${url}/job`, { headers: await draftTest(admin, { body: { state: 'changed' } }, {}) });
    expect((await history()).map((entry) => entry.response)).toEqual([undefined, 'done']);
  });

  it('a draft test on a table route changes no rows, picks nothing and is one row of Traffic', async () => {
    const { admin, history, traffic, url } = await open();
    const { json } = await admin<{ definition?: unknown }>('GET', '/definition');
    const create = (json as { endpoints: { id: string; type: string; action?: string }[] }).endpoints.find((endpoint) => endpoint.type === 'crud' && endpoint.action === 'create');
    const { json: draft } = await admin<{ token: string; header: string }>('POST', '/drafts', { endpointId: create?.id, scenario: { status: 201, body: { id: 7 } }, name: 'created' });
    const reply = await fetch(`${url}/todos`, { method: 'POST', headers: { 'content-type': 'application/json', [draft.header]: draft.token }, body: '{"title":"Buy milk"}' });
    expect(reply.status).toBe(201);
    expect((await admin<{ total: number }>('GET', '/data/todos')).json.total).toBe(0);
    expect((await admin<{ active: unknown }>('GET', '/scenarios')).json.active).toEqual({});
    expect(await history()).toMatchObject([{ source: 'draft', response: 'created', request: { method: 'POST', body: { kind: 'json', text: '{"title":"Buy milk"}' } } }]);
    expect(await traffic()).toHaveLength(1);
  });

  it('a draft that closes the connection is an entry without a status', async () => {
    const { admin, history, url } = await open({}, { network: { preset: 'timeout', timeoutMs: 1 } });
    await expect(fetch(`${url}/job`, { headers: await draftTest(admin, { status: 200 }, {}) })).rejects.toThrow();
    const [entry] = await history();
    expect(entry).toMatchObject({ source: 'draft', error: 'The backend closed the connection without a response.' });
    expect(entry?.status).toBeUndefined();
  });
});
