import { afterEach, describe, expect, it } from 'vitest';

import { alerts, mine, open, problemsOf, start } from './crud-helpers.ts';
import { stopAll } from './helpers.ts';

afterEach(stopAll);

const byId = { path: '/alerts/:id', action: 'update' };
const success = { success: true };

describe('N4: partial', () => {
  it('makes a PUT change and check only the fields it gets', async () => {
    const { guest } = await start(alerts([open({ ...byId, method: 'PUT', partial: true })]));
    expect(await guest('PUT /alerts/2', { topic: 'app' })).toMatchObject({ status: 200, body: { title: 'Two', topic: 'app', read: true } });
    expect(await guest('PUT /alerts/2', { topic: 5 })).toMatchObject({ status: 400, body: { errors: [{ path: 'body.topic' }] } });
    expect((await guest('PUT /alerts/2', { title: null })).status).toBe(400);
  });

  it('is off by default, and can be written down as off', async () => {
    const { guest } = await start(alerts([open({ ...byId, method: 'PUT', partial: false })]));
    expect(await guest('PUT /alerts/2', { title: 'Dos' })).toMatchObject({ status: 200, body: { title: 'Dos', topic: null, read: false } });
  });
});

describe('N4: update by POST', () => {
  it('changes only the fields it gets and responds 200', async () => {
    const { guest, events } = await start(alerts([open({ path: '/alerts/:id/read', method: 'POST', action: 'update', set: { read: true } }), open({ ...byId, method: 'POST' })]));
    expect(await guest('POST /alerts/1/read')).toMatchObject({ status: 200, body: { id: 1, title: 'One', topic: 'news', read: true } });
    expect(await guest('POST /alerts/1', { title: 'Uno' })).toMatchObject({ status: 200, body: { title: 'Uno', topic: 'news', read: true } });
    expect((await guest('POST /alerts/99/read')).status).toBe(404);
    expect(events).toMatchObject([{ name: 'alerts.updated', payload: { id: 1, record: { read: true } } }, { name: 'alerts.updated' }]);
  });
});

describe('N4: reply', () => {
  it('success responds with success and the usual status', async () => {
    const { guest, river, row } = await start(alerts([
      mine({ path: '/alerts', method: 'POST', action: 'create', reply: 'success' }),
      mine({ ...byId, method: 'PATCH', reply: 'success', successStatus: 202 }),
      mine({ path: '/alerts/:id', method: 'DELETE', action: 'delete', reply: 'success' }),
      open({ path: '/open/:id', method: 'PATCH', action: 'update', reply: 'row' }),
    ]));
    expect(await river('POST /alerts', { title: 'New' })).toEqual({ status: 201, body: success });
    expect(await river('PATCH /alerts/1', { title: 'Uno' })).toEqual({ status: 202, body: success });
    expect(await river('DELETE /alerts/1')).toEqual({ status: 200, body: success });
    expect(row(1)).toBeUndefined();
    expect(await guest('PATCH /open/2', {})).toMatchObject({ body: { id: 2 } });
    // Problems keep their shape.
    expect((await river('DELETE /alerts/3')).status).toBe(404);
    expect(await river('POST /alerts', {})).toMatchObject({ status: 400, body: { errors: [{ path: 'body.title' }] } });
  });
});

describe('N4: an id that is no number', () => {
  const routes = [open({ path: '/alerts/:id', method: 'GET', action: 'get' }), open({ ...byId, method: 'PATCH' }), open({ path: '/alerts/:id', method: 'DELETE', action: 'delete' })];

  it.each([400, 422] as const)('responds %i with params.id when invalidStatus is set', async (invalidStatus) => {
    const { guest } = await start(alerts(routes, { invalidStatus }));
    for (const id of ['abc', '0', '-1', '1.5', '9'.repeat(16)]) {
      for (const [method, body] of [['GET'], ['PATCH', {}], ['DELETE']] as const) {
        expect(await guest(`${method} /alerts/${id}`, body), `${method} ${id}`).toMatchObject({ status: invalidStatus, body: { status: invalidStatus, errors: [{ path: 'params.id' }] } });
      }
    }
    expect((await guest('GET /alerts/99')).status).toBe(404);
  });

  it('stays 404 without it', async () => {
    const { guest } = await start(alerts(routes));
    expect((await guest('GET /alerts/abc')).status).toBe(404);
  });

  it('asks for the sign-in first', async () => {
    const { guest, river } = await start(alerts([mine({ path: '/alerts/:id', method: 'GET', action: 'get' })], { invalidStatus: 422 }));
    expect((await guest('GET /alerts/abc')).status).toBe(401);
    expect((await river('GET /alerts/abc')).status).toBe(422);
  });
});

describe('N4: the file refuses write settings without a meaning', () => {
  it.each([
    [open({ path: '/a', method: 'POST', action: 'create', partial: true }), 'partial: Only an update can be partial. Remove "partial".'],
    [open({ ...byId, method: 'PATCH', partial: false }), 'partial: PATCH always changes only the fields it gets. Use PUT to replace the whole row, or remove "partial".'],
    [open({ ...byId, method: 'POST', partial: false }), 'partial: POST always changes only the fields it gets. Use PUT to replace the whole row, or remove "partial".'],
    [open({ path: '/a', method: 'GET', action: 'list', reply: 'success' }), 'reply: A "list" route has to respond with data. Use "reply" on a route that writes, or remove it.'],
    [open({ path: '/a/:id', method: 'GET', action: 'update' }), 'method: A crud "update" endpoint uses PUT, PATCH or POST.'],
  ])('%#', (route, message) => {
    expect(problemsOf(route)).toContain(message);
  });
});
