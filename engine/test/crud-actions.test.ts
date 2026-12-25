import { afterEach, describe, expect, it } from 'vitest';

import { alerts, mine, OCEAN, open, problemsOf, RIVER, start } from './crud-helpers.ts';
import { stopAll } from './helpers.ts';

afterEach(stopAll);

describe('N4: count', () => {
  const unread = { path: '/unread', method: 'GET', action: 'count' };

  it('counts the matching rows of the signed-in person under the chosen name', async () => {
    const { guest, river, ocean } = await start(alerts([
      mine({ ...unread, countName: 'unread', where: { read: false } }),
      open({ path: '/all', method: 'GET', action: 'count' }),
    ]));
    expect(await river('GET /unread')).toEqual({ status: 200, body: { unread: 2 } });
    expect(await ocean('GET /unread')).toEqual({ status: 200, body: { unread: 1 } });
    expect((await guest('GET /unread')).status).toBe(401);
    expect((await guest('GET /all')).body).toEqual({ count: 4 });
  });
});

describe('N4: values', () => {
  it('lists the different values of a field in order, without the empty ones', async () => {
    const seed = ['pear', 'Apple', 'zebra', 'apple', 'Émile', 'pear', '', undefined, 'توت'].map((topic, code) => ({ title: 't', code: String(code), ...(topic === undefined ? {} : { topic }) }));
    const base = alerts([open({ path: '/topics', method: 'GET', action: 'values', field: 'topic' })]);
    const { guest } = await start({ ...base, collections: [{ ...base.collections![0]!, seed }] });
    expect(await guest('GET /topics')).toEqual({ status: 200, body: ['apple', 'Apple', 'Émile', 'pear', 'zebra', 'توت'] });
  });

  it('sorts numbers as numbers and keeps 0 and false', async () => {
    const { guest, backend } = await start(alerts([
      open({ path: '/owners', method: 'GET', action: 'values', field: 'owner' }),
      open({ path: '/reads', method: 'GET', action: 'values', field: 'read' }),
    ]));
    for (const owner of [10, 0]) backend.engine.store.insert('alerts', { title: 'x', owner });
    expect((await guest('GET /owners')).body).toEqual([0, 1, 2, 10]);
    expect((await guest('GET /reads')).body).toEqual([false, true]);
  });

  it('respects where and ownerField', async () => {
    const { river, ocean } = await start(alerts([mine({ path: '/topics', method: 'GET', action: 'values', field: 'topic', where: { read: false } })]));
    expect((await river('GET /topics')).body).toEqual(['news']);
    expect((await ocean('GET /topics')).body).toEqual(['news']);
  });
});

it('N4: count and values of an empty table', async () => {
  const base = alerts([open({ path: '/count', method: 'GET', action: 'count' }), open({ path: '/topics', method: 'GET', action: 'values', field: 'topic' })]);
  const { guest } = await start({ ...base, collections: [{ ...base.collections![0]!, seed: [] }] });
  expect((await guest('GET /count')).body).toEqual({ count: 0 });
  expect((await guest('GET /topics')).body).toEqual([]);
});

describe('N4: updateAll', () => {
  const readAll = { path: '/read-all', method: 'POST', action: 'updateAll', set: { read: true } };

  it('changes every matching row of the signed-in person and tells how many', async () => {
    const { river, guest, row, events } = await start(alerts([mine({ ...readAll, where: { read: false } })]));
    expect((await guest('POST /read-all')).status).toBe(401);
    expect(await river('POST /read-all')).toEqual({ status: 200, body: { updated: 2 } });
    expect([1, 2, 3, 4].map((id) => row(id)?.read)).toEqual([true, true, false, true]);
    // One event for each changed row, as a single update sends.
    expect(events).toMatchObject([{ name: 'alerts.updated', payload: { id: 1, record: { read: true } } }, { name: 'alerts.updated', payload: { id: 4 } }]);
  });

  it('lets two devices of one person do it at the same moment', async () => {
    const { river, events } = await start(alerts([mine({ ...readAll, where: { read: false } })]));
    const both = await Promise.all([river('POST /read-all'), river('POST /read-all')]);
    expect(both.map((response) => response.status)).toEqual([200, 200]);
    expect(both.map((response) => response.body.updated).sort()).toEqual([0, 2]);
    expect(events).toHaveLength(2);
  });

  it('takes values from the request, checked and never for another owner', async () => {
    const { river, row } = await start(alerts([mine({ path: '/all', method: 'PATCH', action: 'updateAll' })]));
    expect((await river('PATCH /all', { topic: 'app', owner: OCEAN })).body).toEqual({ updated: 3 });
    expect([1, 2, 3, 4].map((id) => [row(id)?.owner, row(id)?.topic])).toEqual([[RIVER, 'app'], [RIVER, 'app'], [OCEAN, 'news'], [RIVER, 'app']]);
    expect(await river('PATCH /all', { topic: 1 })).toMatchObject({ status: 400, body: { errors: [{ path: 'body.topic' }] } });
    expect((await river('PATCH /all')).status).toBe(400);
    expect(await river('PATCH /all', {})).toMatchObject({ status: 400, body: { errors: [{ path: 'body', message: 'Send at least one field to change.' }] } });
  });

  it('changes nothing when one row cannot change', async () => {
    const { guest, row, events } = await start(alerts([open({ path: '/all', method: 'PUT', action: 'updateAll' })]));
    expect(await guest('PUT /all', { code: 'same', topic: 'x' })).toMatchObject({ status: 409, body: { errors: [{ path: 'body.code' }] } });
    expect([1, 2, 3, 4].map((id) => row(id)?.code)).toEqual([null, null, null, null]);
    expect(events).toEqual([]);
  });

  it('can respond with success', async () => {
    const { river } = await start(alerts([mine({ ...readAll, reply: 'success', successStatus: 202 })]));
    expect(await river('POST /read-all')).toEqual({ status: 202, body: { success: true } });
  });
});

describe('N4: the file refuses actions that cannot work', () => {
  const get = { path: '/a', method: 'GET' };
  it.each([
    [open({ ...get, action: 'values' }), 'field: A "values" route needs "field": the field whose values it lists.'],
    [open({ ...get, action: 'values', field: 'ghost' }), 'field: Collection "alerts" has no field "ghost".'],
    [open({ ...get, action: 'values', field: 'meta' }), 'field: The values of a json field cannot be sorted. Use another field.'],
    [open({ ...get, action: 'values', field: 'topic', hiddenFields: ['topic'] }), 'field: "topic" is one of the hiddenFields of this route. Show it, or use another field.'],
    [open({ ...get, action: 'list', field: 'topic' }), 'field: Only a "values" route reads "field". Remove it, or set action to "values".'],
    [open({ ...get, action: 'list', countName: 'n' }), 'countName: Only a "count" route reads "countName". Remove it, or set action to "count".'],
    [open({ ...get, action: 'count', set: { read: true } }), 'set: A "count" route writes no values.'],
    [open({ ...get, action: 'count', reply: 'success' }), 'reply: A "count" route has to respond with data.'],
    [open({ ...get, action: 'count', method: 'POST' }), 'method: A crud "count" endpoint uses GET.'],
    [open({ ...get, action: 'updateAll' }), 'method: A crud "updateAll" endpoint uses POST, PUT or PATCH.'],
    [open({ path: '/a/:id', method: 'POST', action: 'updateAll' }), 'path: This action takes no ":id" segment.'],
    [open({ path: '/a', method: 'POST', action: 'updateAll', reply: 'row' }), 'reply: An "updateAll" route has no single row to respond with. Use "success", or remove "reply" to get the number of changed rows.'],
    [open({ path: '/a', method: 'POST', action: 'updateAll', partial: true }), 'partial: An "updateAll" route always changes only the fields it gets. Remove "partial".'],
  ])('%#', (route, message) => {
    expect(problemsOf(route)).toContain(message);
  });
});
