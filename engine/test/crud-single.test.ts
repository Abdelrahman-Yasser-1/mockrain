import { afterEach, describe, expect, it } from 'vitest';

import { buildOpenApi } from '../src/openapi.ts';
import { parseBackend, type BackendInput } from '../src/schema.ts';
import { generateTypes } from '../src/types-gen.ts';

import { alerts, issuesOf, OCEAN, RIVER, start, type Rig } from './crud-helpers.ts';
import { stopAll } from './helpers.ts';

afterEach(stopAll);

type Route = NonNullable<BackendInput['endpoints']>[number];
const settings = (route: Record<string, unknown>): Route => ({ id: `${String(route.method)} settings`, type: 'crud', collection: 'settings', path: '/settings', auth: 'bearer', ownerField: 'person', single: true, ...route }) as Route;
const read = settings({ method: 'GET', action: 'get' });
const save = settings({ method: 'PUT', action: 'update' });
const fields = [
  { name: 'person', type: 'number' as const, required: true, unique: true },
  { name: 'news', type: 'boolean' as const, required: true, default: true },
  { name: 'language', type: 'string' as const },
  { name: 'plan', type: 'string' as const, default: 'free' },
];
const backend = (routes: Route[] = [read, save], extraFields: object[] = []): BackendInput => {
  const base = alerts(routes);
  return { ...base, collections: [...base.collections!, { name: 'settings', fields: [...fields, ...extraFields] as typeof fields }] };
};
const rows = (rig: Rig): Record<string, unknown>[] => rig.backend.engine.store.list('settings').rows;
const defaults = { news: true, language: null, plan: 'free' };

describe('N4: single', () => {
  it('gives the defaults until something is saved, without saving them', async () => {
    const rig = await start(backend());
    expect(await rig.river('GET /settings')).toEqual({ status: 200, body: defaults });
    expect(rows(rig)).toEqual([]);
    expect((await rig.guest('GET /settings')).status).toBe(401);
    expect((await rig.guest('PUT /settings', {})).status).toBe(401);
  });

  it('saves only what was sent, one row for each person, without the id and the owner', async () => {
    const rig = await start(backend());
    expect(await rig.river('PUT /settings', { news: false })).toEqual({ status: 200, body: { ...defaults, news: false } });
    expect(await rig.river('PUT /settings', { language: 'ar' })).toEqual({ status: 200, body: { news: false, language: 'ar', plan: 'free' } });
    expect((await rig.river('GET /settings')).body).toEqual({ news: false, language: 'ar', plan: 'free' });
    expect((await rig.ocean('GET /settings')).body).toEqual(defaults);
    // Nobody can save for somebody else.
    await rig.ocean('PUT /settings', { person: RIVER, plan: 'pro' });
    expect(rows(rig)).toMatchObject([{ person: RIVER, plan: 'free' }, { person: OCEAN, plan: 'pro' }]);
    expect(rig.events.map((event) => event.name)).toEqual(['settings.created', 'settings.updated', 'settings.created']);
  });

  it('checks the fields of the first save and of the next ones', async () => {
    const rig = await start(backend());
    for (let i = 0; i < 2; i += 1) {
      expect(await rig.river('PUT /settings', { news: 'yes' })).toMatchObject({ status: 400, body: { errors: [{ path: 'body.news' }] } });
      expect((await rig.river('PUT /settings')).status).toBe(400);
      await rig.river('PUT /settings', {});
    }
    expect(rows(rig)).toHaveLength(1);
  });

  it('makes one row when two first saves come at the same time', async () => {
    const rig = await start(backend());
    const both = await Promise.all([rig.river('PUT /settings', { news: false }), rig.river('PUT /settings', { language: 'en' })]);
    expect(both.map((response) => response.status)).toEqual([200, 200]);
    expect(rows(rig)).toMatchObject([{ person: RIVER, news: false, language: 'en' }]);
  });

  it('uses the first row when the table already has more for one person', async () => {
    const base = backend();
    const seed = [{ person: RIVER, plan: 'a' }, { person: RIVER, plan: 'b' }];
    const table = { name: 'settings', fields: fields.map((field) => ({ ...field, unique: false })), seed };
    const rig = await start({ ...base, collections: [base.collections![0]!, table] });
    await rig.river('PUT /settings', { plan: 'c' });
    expect((await rig.river('GET /settings')).body).toMatchObject({ plan: 'c' });
    expect(rows(rig)).toMatchObject([{ plan: 'c' }, { plan: 'b' }]);
  });

  it('hides hiddenFields and works with set and reply', async () => {
    const rig = await start(backend([{ ...read, hiddenFields: ['plan'] } as Route, { ...save, method: 'POST', set: { news: false }, reply: 'success' } as Route]));
    expect((await rig.river('GET /settings')).body).toEqual({ news: true, language: null });
    expect(await rig.river('POST /settings')).toEqual({ status: 200, body: { success: true } });
    expect((await rig.river('GET /settings')).body).toEqual({ news: false, language: null });
  });

  it('goes with the account', async () => {
    const rig = await start(backend([read, save, { id: 'close', type: 'auth', action: 'deleteMe', method: 'POST', path: '/close', auth: 'bearer' }]));
    await rig.river('PUT /settings', { news: false });
    await rig.ocean('PUT /settings', { news: false });
    expect((await rig.river('POST /close', { password: 'pass1234' })).status).toBe(200);
    expect(rows(rig)).toMatchObject([{ person: OCEAN }]);
    expect((await rig.river('GET /settings')).status).toBe(401);
    expect((await rig.river('PUT /settings', { news: true })).status).toBe(401);
    expect(rows(rig)).toHaveLength(1);
  });
});

describe('N4: the file refuses a single that cannot work', () => {
  const route = (extra: Record<string, unknown>): Route => ({ ...read, ...extra }) as Route;
  it.each([
    [route({ ownerField: undefined }), 'single: One row for each person needs "ownerField": the field that holds the id of the signed-in user.'],
    [route({ action: 'list' }), 'single: Only get and update work with one row for each person. Remove "single", or change the action.'],
    [route({ action: 'create', method: 'POST' }), 'single: Only get and update work with one row for each person.'],
    [route({ path: '/settings/:id' }), 'path: A "single" route finds the row by the signed-in user. Remove ":id" from the path.'],
    [route({ where: { news: true } }), 'where: A "single" route always uses the row of the signed-in user. Remove "where".'],
    [route({ action: 'update', method: 'PUT', partial: false }), 'partial: A "single" route always changes only the fields it gets. Remove "partial".'],
  ])('%#', (wrong, message) => {
    expect(issuesOf(backend([wrong])).join('\n')).toContain(message);
  });

  it('when a person who saved nothing has no value for a required field', () => {
    const extra = [{ name: 'city', type: 'string', required: true }];
    expect(issuesOf(backend([read], extra))).toEqual(['endpoints[1].single: "city" is required and has no default, so a person who saved nothing has no value for it. Give it a default, or make it optional.']);
    expect(issuesOf(backend([{ ...save, set: { city: 'Rome' } } as Route], extra))).toEqual([]);
  });

  it('and accepts partial true and single false', () => {
    expect(issuesOf(backend([{ ...save, partial: true } as Route]))).toEqual([]);
    expect(issuesOf(alerts([{ id: 'a', type: 'crud', collection: 'alerts', action: 'list', method: 'GET', path: '/a', single: false }]))).toEqual([]);
  });
});

it('N4: the OpenAPI export and the types of a single row leave out the id and the owner', () => {
  const parsed = parseBackend(backend());
  const { paths } = buildOpenApi(parsed) as unknown as { paths: Record<string, Record<string, { parameters?: unknown; requestBody?: { content: { 'application/json': { schema: { properties: object; required?: unknown } } } }; responses: Record<string, { content: { 'application/json': { schema: { properties: object; required: string[] } } } }> }>> };
  const { get, put } = paths['/settings']!;
  for (const operation of [get!, put!]) {
    const schema = operation.responses['200']!.content['application/json'].schema;
    expect(Object.keys(schema.properties)).toEqual(['language', 'news', 'plan']);
    expect(schema.required).toEqual(['news']);
    expect(operation.parameters).toBeUndefined();
    expect(operation.responses).not.toHaveProperty('404');
  }
  const body = put!.requestBody!.content['application/json'].schema;
  expect(Object.keys(body.properties)).toEqual(['language', 'news', 'plan']);
  expect(body).not.toHaveProperty('required');
  expect(generateTypes(parsed)).toMatch(/interface GETSettingsResponse \{\n {2}language\?: string \| null;/);
});
