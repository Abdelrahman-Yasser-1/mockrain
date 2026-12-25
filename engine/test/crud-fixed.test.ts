import { afterEach, describe, expect, it } from 'vitest';

import { alerts, mine, open, problemsOf, RIVER, start } from './crud-helpers.ts';
import { stopAll } from './helpers.ts';

afterEach(stopAll);

const titles = (body: Record<string, unknown>): string[] => (body.alerts as { title: string }[]).map((row) => row.title);

describe('N4: where', () => {
  it('limits a list, together with the filters of the request', async () => {
    const { guest } = await start(alerts([
      open({ path: '/unread', method: 'GET', action: 'list', where: { read: false } }),
      open({ path: '/never', method: 'GET', action: 'list', where: { readAt: null, topic: 'news' } }),
    ]));
    expect((await guest('GET /unread')).body).toMatchObject({ total: 3 });
    expect(titles((await guest('GET /unread?topic=news')).body)).toEqual(['One', 'Three']);
    // The request cannot widen it.
    expect((await guest('GET /unread?read=true')).body).toMatchObject({ total: 0 });
    // null stands for an empty field.
    expect(titles((await guest('GET /never')).body)).toEqual(['One', 'Three']);
  });

  it('hides a row that does not match from get, update and delete', async () => {
    const at = { path: '/unread/:id', where: { read: false } };
    const { guest, row } = await start(alerts([
      open({ ...at, method: 'GET', action: 'get' }),
      open({ ...at, method: 'PATCH', action: 'update' }),
      open({ ...at, method: 'DELETE', action: 'delete' }),
    ]));
    expect((await guest('GET /unread/1')).status).toBe(200);
    for (const [method, body] of [['GET'], ['PATCH', { title: 'x' }], ['DELETE']] as const) expect((await guest(`${method} /unread/2`, body)).status, method).toBe(404);
    expect(row(2)).toMatchObject({ title: 'Two' });
    expect((await guest('DELETE /unread/1')).status).toBe(200);
  });
});

describe('N4: set', () => {
  it('gives a write its fixed values, whatever the request says', async () => {
    const { guest, river, row } = await start(alerts([
      mine({ path: '/alerts', method: 'POST', action: 'create', set: { topic: 'app', meta: { from: 'app' } } }),
      open({ path: '/alerts/:id', method: 'PATCH', action: 'update', set: { read: true } }),
    ]));
    const made = await river('POST /alerts', { title: 'New', topic: 7, owner: 2 });
    expect(made).toMatchObject({ status: 201, body: { id: 5, title: 'New', topic: 'app', owner: RIVER, meta: { from: 'app' } } });
    // A wrong value for a fixed field does not matter; one for another field does.
    expect(await guest('PATCH /alerts/1', { read: 'no' })).toMatchObject({ status: 200, body: { read: true } });
    expect(await guest('PATCH /alerts/1', { read: 'no', title: 1 })).toMatchObject({ status: 400, body: { errors: [{ path: 'body.title' }] } });
    expect(row(1)).toMatchObject({ title: 'One' });
  });

  it('needs no body, and then a PUT changes only the fixed values', async () => {
    const { guest, river } = await start(alerts([
      mine({ path: '/alerts', method: 'POST', action: 'create', set: { title: 'Hello' } }),
      open({ path: '/alerts/:id', method: 'PUT', action: 'update', set: { read: true } }),
    ]));
    expect(await river('POST /alerts')).toMatchObject({ status: 201, body: { title: 'Hello', owner: RIVER } });
    expect(await guest('PUT /alerts/1')).toMatchObject({ status: 200, body: { title: 'One', topic: 'news', read: true } });
    // With a body it is the PUT it always was, and a body that is no object is still wrong.
    expect(await guest('PUT /alerts/1', { title: 'Uno' })).toMatchObject({ status: 200, body: { title: 'Uno', topic: null, read: true } });
    for (const body of [[], 'text', null]) expect((await guest('PUT /alerts/1', body)).status).toBe(400);
  });
});

describe('N4: the file refuses a where or set without a meaning', () => {
  const list = { path: '/a', method: 'GET', action: 'list' };
  const create = { path: '/a', method: 'POST', action: 'create' };
  it.each([
    [open({ ...list, where: { ghost: 1 } }), 'where.ghost: Collection "alerts" has no field "ghost".'],
    [open({ ...list, where: { id: 1 } }), 'where.id: Collection "alerts" has no field "id".'],
    [open({ ...list, where: { read: 'yes' } }), 'where.read: Must be true or false.'],
    [open({ ...list, where: { read: null } }), 'where.read: "read" is required, so it is never empty. Use a value, or make the field optional.'],
    [open({ ...list, where: { meta: 'x' } }), 'where.meta: A json field cannot be compared. Use another field.'],
    [open({ ...list, where: {} }), 'where: Name at least one field, or remove "where".'],
    [open({ ...create, where: { read: false } }), 'where: A new row has nothing to filter. Use "set" to give it fixed values.'],
    [mine({ ...list, where: { owner: 1 } }), 'where.owner: ownerField already keeps this route to the rows of the signed-in user. Remove it here.'],
    [open({ ...list, set: { read: true } }), 'set: A "list" route writes no values. Use "set" with create, update or updateAll.'],
    [open({ path: '/a/:id', method: 'DELETE', action: 'delete', set: { read: true } }), 'set: A "delete" route writes no values. Use "set" with create, update or updateAll.'],
    [open({ ...create, set: { ghost: 1 } }), 'set.ghost: Collection "alerts" has no field "ghost".'],
    [open({ ...create, set: { readAt: 'now' } }), 'set.readAt: Must be an ISO 8601 date'],
    [open({ ...create, set: { title: null } }), 'set.title: "title" is required and cannot be emptied.'],
    [open({ ...create, set: { code: 'A' } }), 'set.code: "code" is unique, so only one row could hold this value. Use another field.'],
    [open({ ...create, set: {} }), 'set: Name at least one field, or remove "set".'],
    [mine({ ...create, set: { owner: 2 } }), 'set.owner: ownerField already sets this field to the signed-in user. Remove it here.'],
  ])('%#', (route, message) => {
    expect(problemsOf(route)).toContain(message);
  });

  it('and accepts the ones that work', () => {
    expect(problemsOf(open({ ...list, where: { read: false, topic: 'a', readAt: null } }))).toBe('');
    expect(problemsOf(open({ ...create, set: { read: true, topic: null, meta: [1], owner: 3 } }))).toBe('');
  });
});
