import { createHash } from 'node:crypto';

import { afterEach, expect, it } from 'vitest';

import { buildOpenApi } from '../src/openapi.ts';
import { parseBackend, type BackendInput } from '../src/schema.ts';
import { generateTypes } from '../src/types-gen.ts';

import { serve, stopAll } from './helpers.ts';

afterEach(stopAll);

/** A backend file from before the row actions of T17.N4. The responses below were recorded before they were added. */
const crud = { type: 'crud' as const, collection: 'notes' };
const old: BackendInput = {
  name: 'Old',
  collections: [
    {
      name: 'notes',
      fields: [
        { name: 'title', type: 'string', required: true, unique: true },
        { name: 'before', type: 'string' },
        { name: 'done', type: 'boolean', default: false },
        { name: 'secret', type: 'string' },
      ],
      seed: [{ title: 'One', before: 'noon', secret: 'x' }, { title: 'Two', done: true }],
    },
  ],
  endpoints: [
    { ...crud, id: 'list', action: 'list', method: 'GET', path: '/notes', hiddenFields: ['secret'] },
    { ...crud, id: 'paged', action: 'list', method: 'GET', path: '/paged', listShape: 'paged', defaultLimit: 1 },
    { ...crud, id: 'get', action: 'get', method: 'GET', path: '/notes/:id', listShape: 'paged' },
    { ...crud, id: 'create', action: 'create', method: 'POST', path: '/notes' },
    { ...crud, id: 'replace', action: 'update', method: 'PUT', path: '/notes/:id' },
    { ...crud, id: 'patch', action: 'update', method: 'PATCH', path: '/notes/:id' },
    { ...crud, id: 'delete', action: 'delete', method: 'DELETE', path: '/notes/:id' },
  ],
};

const calls: [action: string, request: string, body?: unknown][] = [
  ['list', 'GET /notes'],
  ['list, filtered by a field named before', 'GET /notes?before=noon&limit=0'],
  ['list, wrong limit', 'GET /notes?limit=x'],
  ['paged list', 'GET /paged?page=2'],
  ['get', 'GET /notes/1'],
  ['get, an id that is no number', 'GET /notes/abc'],
  ['create', 'POST /notes', { title: 'Three' }],
  ['create, without a body', 'POST /notes'],
  ['create, taken value', 'POST /notes', { title: 'One' }],
  ['patch', 'PATCH /notes/1', { done: true }],
  ['replace', 'PUT /notes/1', { title: 'Uno' }],
  ['replace, missing field', 'PUT /notes/1', { done: true }],
  ['update, unknown row', 'PATCH /notes/99', {}],
  ['delete', 'DELETE /notes/1'],
  ['delete, unknown row', 'DELETE /notes/1'],
];

it('N4: a backend file from before responds byte for byte as before, for each action', async () => {
  const { url } = await serve(old, { adminListener: false, now: () => new Date('2026-01-02T03:04:05.000Z') });
  const seen: string[] = [];
  for (const [action, request, body] of calls) {
    const [method = '', path = ''] = request.split(' ');
    const response = await fetch(url + path, { method, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
    seen.push(`${action}: ${String(response.status)} ${String(response.headers.get('content-type'))} ${await response.text()}`);
  }
  expect(seen).toMatchInlineSnapshot(`
    [
      "list: 200 application/json; charset=utf-8 {"notes":[{"id":1,"title":"One","before":"noon","done":false},{"id":2,"title":"Two","before":null,"done":true}],"total":2,"skip":0,"limit":2}",
      "list, filtered by a field named before: 200 application/json; charset=utf-8 {"notes":[{"id":1,"title":"One","before":"noon","done":false}],"total":1,"skip":0,"limit":1}",
      "list, wrong limit: 400 application/problem+json {"type":"about:blank","title":"Bad Request","status":400,"detail":"query.limit: Must be a whole number, 0 or more.","errors":[{"path":"query.limit","message":"Must be a whole number, 0 or more."}],"message":"query.limit: Must be a whole number, 0 or more."}",
      "paged list: 200 application/json; charset=utf-8 {"items":[{"id":2,"title":"Two","before":null,"done":true,"secret":null}],"total":2,"page":2,"pageSize":1}",
      "get: 200 application/json; charset=utf-8 {"id":1,"title":"One","before":"noon","done":false,"secret":"x"}",
      "get, an id that is no number: 404 application/problem+json {"type":"about:blank","title":"Not Found","status":404,"detail":"notes with id 'abc' not found.","message":"notes with id 'abc' not found."}",
      "create: 201 application/json; charset=utf-8 {"id":3,"title":"Three","before":null,"done":false,"secret":null}",
      "create, without a body: 400 application/problem+json {"type":"about:blank","title":"Bad Request","status":400,"detail":"body: Send a JSON object.","errors":[{"path":"body","message":"Send a JSON object."}],"message":"body: Send a JSON object."}",
      "create, taken value: 409 application/problem+json {"type":"about:blank","title":"Conflict","status":409,"detail":"The value of \\"title\\" already exists.","errors":[{"path":"body.title","message":"Already exists."}],"message":"The value of \\"title\\" already exists."}",
      "patch: 200 application/json; charset=utf-8 {"id":1,"title":"One","before":"noon","done":true,"secret":"x"}",
      "replace: 200 application/json; charset=utf-8 {"id":1,"title":"Uno","before":null,"done":false,"secret":null}",
      "replace, missing field: 400 application/problem+json {"type":"about:blank","title":"Bad Request","status":400,"detail":"body.title: Required.","errors":[{"path":"body.title","message":"Required."}],"message":"body.title: Required."}",
      "update, unknown row: 404 application/problem+json {"type":"about:blank","title":"Not Found","status":404,"detail":"notes with id '99' not found.","message":"notes with id '99' not found."}",
      "delete: 200 application/json; charset=utf-8 {"id":1,"title":"Uno","before":null,"done":false,"secret":null,"isDeleted":true,"deletedOn":"2026-01-02T03:04:05.000Z"}",
      "delete, unknown row: 404 application/problem+json {"type":"about:blank","title":"Not Found","status":404,"detail":"notes with id '1' not found.","message":"notes with id '1' not found."}",
    ]
  `);
});

it('N4: the parsed file, its OpenAPI export and its types stay as they were', () => {
  const parsed = parseBackend(old);
  const hash = (value: string): string => createHash('sha256').update(value).digest('hex').slice(0, 16);
  expect(parsed.endpoints[0]).toMatchInlineSnapshot(`
    {
      "action": "list",
      "auth": "none",
      "collection": "notes",
      "defaultLimit": 30,
      "deleteMarkers": true,
      "hiddenFields": [
        "secret",
      ],
      "id": "list",
      "listShape": "dummyjson",
      "media": "id",
      "method": "GET",
      "path": "/notes",
      "scenarios": {},
      "type": "crud",
      "unknownFields": "reject",
    }
  `);
  // T17.N7 corrected the descriptions on purpose: hidden fields are gone, `sortBy`, `order` and the delete marks are named,
  // and a PATCH requires no field. The responses above did not change.
  expect(hash(JSON.stringify(buildOpenApi(parsed)))).toMatchInlineSnapshot(`"01a861311cfd0a3f"`);
  expect(hash(generateTypes(parsed))).toMatchInlineSnapshot(`"6c02c880c33c96ca"`);
});
