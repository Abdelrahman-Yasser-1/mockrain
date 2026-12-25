import { afterEach, expect, it } from 'vitest';
import { buildOpenApi } from '../src/openapi.ts';
import { BackendSchema, type BackendInput } from '../src/schema.ts';
import { settingsChanged } from '../src/roles.ts';
import { json, serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const definition: BackendInput = {
  name: 'Rules',
  collections: [{ name: 'notes', fields: [{ name: 'title', type: 'string', required: true, unique: true }], seed: [{ title: 'Taken' }] }],
  contentTypes: [{ name: 'article' }],
  endpoints: [
    { id: 'create', type: 'crud', action: 'create', collection: 'notes', method: 'POST', path: '/notes' },
    { id: 'signup', type: 'auth', action: 'register', method: 'POST', path: '/signup' },
    { id: 'add', type: 'users', action: 'add', method: 'POST', path: '/users' },
    { id: 'checked', type: 'static', method: 'POST', path: '/checked', body: {}, request: { body: { type: 'object' }, bodyRequired: true, invalidRequests: 'reject' } },
    { id: 'literal', type: 'static', method: 'GET', path: '/literal', status: 409, body: { message: 'Conflict' } },
  ],
};

it('N2-AC-2: response settings change field problems and conflicts together', async () => {
  const { backend, url } = await serve(definition, { port: 8671, adminPort: 8672 });
  const settings = 'http://127.0.0.1:' + String(backend.admin.port) + '/__admin/settings/responses';
  const save = (value: unknown) => fetch(settings, {
    method: 'PUT', headers: { authorization: 'Bearer ' + backend.admin.token, 'content-type': 'application/json' },
    body: JSON.stringify(value),
  });
  async function check(status: number, conflict: number) {
    for (const path of ['/checked', '/notes', '/signup', '/users', '/content/article?locale=unknown']) {
      const res = await fetch(url + path, { method: path.startsWith('/content') ? 'GET' : 'POST' });
      expect(res.status, path).toBe(status);
      expect(await json(res)).toMatchObject({ status, errors: expect.any(Array) });
    }
    const taken = await fetch(url + '/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"title":"Taken"}' });
    expect(taken.status).toBe(conflict);
    expect(await json(taken)).toMatchObject({ status: conflict, errors: [{ path: 'body.title' }] });
    expect((await fetch(url + '/literal')).status).toBe(409);
  }
  await check(400, 409);
  expect((await save({ invalidStatus: 200 })).status).toBe(400);
  expect(await json(await save({ invalidStatus: 422 }))).toMatchObject({ invalidStatus: 422 });
  await check(422, 422);
  expect(settingsChanged({}, { invalidStatus: 422 })).toBe(true);
  // Existing clients only send the response fields they know.
  expect(await json(await save({ responseTemplates: {} }))).toMatchObject({ invalidStatus: 422 });
  await save({ invalidStatus: 400 });
  await check(400, 400);
  await save({ invalidStatus: null });
  await check(400, 409);
});

it('N2-AC-2: OpenAPI uses the selected status for each request rule', () => {
  const spec = buildOpenApi(BackendSchema.parse({ ...definition, invalidStatus: 422 }));
  for (const path of ['/checked', '/notes', '/signup', '/users', '/content/article']) {
    const responses = ['paths', path, path.startsWith('/content') ? 'get' : 'post', 'responses'];
    expect(spec).toHaveProperty([...responses, '422']);
    expect(spec).not.toHaveProperty([...responses, '409']);
  }
});
