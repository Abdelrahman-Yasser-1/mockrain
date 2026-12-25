import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Transport } from '../src/outbound.ts';
import type { BackendInput } from '../src/schema.ts';

import { alerts, mine, OCEAN, RIVER, start } from './crud-helpers.ts';
import { stopAll } from './helpers.ts';

afterEach(stopAll);

const at = { path: '/alerts/:id' };
const routes = [
  mine({ path: '/alerts', method: 'GET', action: 'list', listShape: 'cursor' }),
  mine({ path: '/topics', method: 'GET', action: 'values', field: 'title' }),
  mine({ path: '/count', method: 'GET', action: 'count' }),
  mine({ ...at, method: 'GET', action: 'get' }),
  mine({ ...at, method: 'PUT', action: 'update', partial: true }),
  mine({ ...at, method: 'DELETE', action: 'delete', reply: 'success' }),
  mine({ path: '/alerts/:id/read', method: 'POST', action: 'update', set: { read: true }, reply: 'success' }),
  mine({ path: '/read-all', method: 'POST', action: 'updateAll', set: { read: true } }),
  mine({ path: '/mine', method: 'GET', action: 'get', single: true }),
  mine({ path: '/mine', method: 'PUT', action: 'update', single: true }),
];
/** The alerts with a default title, which `single` needs to show a person who saved nothing. */
const backend = (extra: Partial<BackendInput> = {}): BackendInput => {
  const base = alerts(routes, extra);
  const table = base.collections![0]!;
  return { ...base, collections: [{ ...table, fields: table.fields!.map((field) => (field.name === 'title' ? { ...field, default: 'Untitled' } : field)) }] };
};

describe('one user can never read or change a row of another user', () => {
  // Ocean owns alert 3. Alerts 1, 2 and 4 belong to river.
  it.each([
    ['GET /alerts', undefined, 200, { alerts: [{ id: 3 }], next: null }],
    ['GET /alerts?before=5&owner=1', undefined, 200, { alerts: [], next: null }],
    ['GET /topics', undefined, 200, ['Three']],
    ['GET /topics?owner=1', undefined, 200, ['Three']],
    ['GET /count', undefined, 200, { count: 1 }],
    ['GET /count?owner=1', undefined, 200, { count: 1 }],
    ['GET /alerts/1', undefined, 404, {}],
    ['PUT /alerts/1', { title: 'Taken', owner: OCEAN }, 404, {}],
    ['PUT /alerts/3', { owner: RIVER }, 200, { id: 3, owner: OCEAN }],
    ['DELETE /alerts/1', undefined, 404, {}],
    ['POST /alerts/1/read', undefined, 404, {}],
    ['POST /read-all', { owner: RIVER }, 200, { updated: 1 }],
    ['GET /mine', undefined, 200, { title: 'Three' }],
    ['PUT /mine', { owner: RIVER, topic: 'x' }, 200, { topic: 'x' }],
  ])('N4-AC-2: %s %j', async (request, body, status, shape) => {
    const { ocean, row } = await start(backend());
    const before = [1, 2, 4].map(row);
    expect(await ocean(request, body)).toMatchObject({ status, body: shape });
    expect([1, 2, 4].map(row)).toEqual(before);
    expect(row(3)?.owner).toBe(OCEAN);
  });

  it('N4-AC-2: and nobody can without a sign-in', async () => {
    const { guest, row } = await start(backend());
    const before = [1, 2, 3, 4].map(row);
    for (const route of routes) expect((await guest(`${String(route.method)} ${route.path.replace(':id', '1')}`)).status, route.id).toBe(401);
    expect([1, 2, 3, 4].map(row)).toEqual(before);
  });
});

describe('N4: the new actions behave like the others', () => {
  it('leave hidden fields out of their responses', async () => {
    const { river } = await start(alerts([
      mine({ path: '/alerts', method: 'GET', action: 'list', listShape: 'cursor', hiddenFields: ['title'] }),
      mine({ ...at, method: 'POST', action: 'update', set: { title: 'Secret' }, hiddenFields: ['title'] }),
    ]));
    expect(JSON.stringify((await river('GET /alerts')).body)).not.toContain('title');
    expect(await river('POST /alerts/1')).toMatchObject({ status: 200, body: { id: 1 } });
    expect((await river('POST /alerts/1')).body).not.toHaveProperty('title');
    // A hidden field cannot be used to find rows either.
    expect((await river('GET /alerts?title=Two')).body.alerts).toHaveLength(3);
  });

  it('call webhooks once for each changed row', async () => {
    const sent: string[] = [];
    const transport: Transport = (request) => {
      sent.push(String(request.body));
      return Promise.resolve({ status: 200, body: 'ok' });
    };
    const { river } = await start(backend({ webhooks: [{ id: 'changed', url: 'http://127.0.0.1:9/hook', events: ['alerts.updated'] }] }), { webhookTransport: transport });
    expect((await river('POST /read-all')).body).toEqual({ updated: 3 });
    await vi.waitFor(() => expect(sent).toHaveLength(3));
    expect(sent.map((body) => (JSON.parse(body) as { data: { id: number } }).data.id).sort()).toEqual([1, 2, 4]);
  });

  it('take scenarios, which change no row, and are in the request log', async () => {
    const { river, row, backend: running } = await start(backend());
    running.engine.setScenario('POST /read-all', 'serverError');
    expect((await river('POST /read-all')).status).toBe(500);
    expect(row(1)?.read).toBe(false);
    running.engine.clearScenario();
    await river('POST /read-all');
    await stopAll();
    const logs = join(running.engine.folder.dataDir, 'logs');
    const lines = readdirSync(logs).filter((name) => name.startsWith('requests-')).flatMap((name) => readFileSync(join(logs, name), 'utf8').trim().split('\n'));
    const logged = lines.map((line) => JSON.parse(line) as Record<string, unknown>).filter((entry) => entry.url === '/read-all');
    expect(logged).toMatchObject([{ status: 500, scenario: 'serverError', matchedBy: 'forced' }, { status: 200, matchedBy: 'normal' }]);
  });
});
