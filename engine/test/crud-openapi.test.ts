import { describe, expect, it } from 'vitest';

import { buildOpenApi } from '../src/openapi.ts';
import { parseBackend, type BackendInput } from '../src/schema.ts';
import { generateTypes } from '../src/types-gen.ts';

import { alerts, mine, open } from './crud-helpers.ts';

type Route = Parameters<typeof alerts>[0][number];
interface Operation {
  parameters?: { name: string; in: string; schema: unknown }[];
  requestBody?: { required: boolean; content: { 'application/json': { schema: Record<string, unknown> } } };
  responses: Record<string, { content: Record<string, { schema: unknown }> }>;
}

/** The export of one route: its operation, and the schema of its body and of its success response. */
function exported(route: Route, extra: Partial<BackendInput> = {}): { op: Operation; body: Record<string, unknown> | undefined; response: unknown; document: { components: { schemas: object } } } {
  const document = buildOpenApi(parseBackend(alerts([route], extra))) as unknown as { paths: Record<string, Record<string, Operation>>; components: { schemas: object } };
  const op = document.paths[route.path.replace(':id', '{id}')]?.[route.method?.toLowerCase() ?? ''];
  if (op === undefined) throw new Error('The route is not in the export.');
  const good = Object.keys(op.responses).find((status) => status.startsWith('2')) ?? '';
  return { op, document, body: op.requestBody?.content['application/json'].schema, response: op.responses[good]?.content['application/json']?.schema };
}

const update = { path: '/alerts/:id', action: 'update' };

describe('N4: the OpenAPI export of the write settings', () => {
  it('leaves out what a partial update need not send, and what the route sets itself', () => {
    const { op, body } = exported(mine({ ...update, method: 'PUT', partial: true, set: { read: true } }));
    expect(op.requestBody?.required).toBe(false);
    expect(body).not.toHaveProperty('required');
    expect(Object.keys(body?.properties as object)).toEqual(['code', 'meta', 'readAt', 'title', 'topic']);
  });

  it('keeps the required fields of a create that sets others', () => {
    const create = { path: '/alerts', method: 'POST', action: 'create' };
    expect(exported(open({ ...create, set: { topic: 'app' } })).op.requestBody).toMatchObject({ required: true, content: { 'application/json': { schema: { required: ['title'] } } } });
    // Everything it needs is fixed, so nothing has to be sent.
    expect(exported(open({ ...create, set: { title: 'Hi' } })).op.requestBody).toMatchObject({ required: false });
  });

  it('describes an update by POST as partial', () => {
    const { op, body } = exported(open({ ...update, method: 'POST' }));
    expect(op.requestBody?.required).toBe(true);
    expect(body).toMatchObject({ type: 'object', properties: { title: { type: 'string' }, read: { type: 'boolean' } } });
    expect(body).not.toHaveProperty('required');
  });

  it('describes reply success, also without a sign-in route, with the status it has', () => {
    const route = open({ ...update, method: 'PATCH', reply: 'success', successStatus: 202 });
    const { op, response } = exported(route);
    expect(Object.keys(op.responses)).toContain('202');
    expect(response).toEqual({ $ref: '#/components/schemas/Success' });
    const alone = parseBackend({ ...alerts([route]), endpoints: [route] });
    expect(buildOpenApi(alone)).toMatchObject({ components: { schemas: { Success: { required: ['success'] } } } });
    expect(generateTypes(alone)).toContain('Response = Success;');
  });

  it('names the status of an id that is no number only when there is one', () => {
    const get = open({ path: '/alerts/:id', method: 'GET', action: 'get' });
    expect(exported(get, { invalidStatus: 422 }).op.responses).toHaveProperty('422');
    expect(Object.keys(exported(get).op.responses)).toEqual(['200', '404']);
  });
});

describe('N4: the OpenAPI export of the table actions', () => {
  it('describes count, values and updateAll', () => {
    expect(exported(mine({ path: '/unread', method: 'GET', action: 'count', countName: 'unread' }))).toMatchObject({ response: { properties: { unread: { type: 'integer' } }, required: ['unread'] } });
    expect(exported(open({ path: '/topics', method: 'GET', action: 'values', field: 'topic' })).response).toEqual({ type: 'array', items: { type: 'string' } });
    const all = exported(open({ path: '/all', method: 'POST', action: 'updateAll', set: { read: true } }));
    expect(all).toMatchObject({ op: { requestBody: { required: false } }, response: { properties: { updated: { type: 'integer' } }, required: ['updated'] } });
    expect(all.body).not.toHaveProperty('required');
    expect(Object.keys(all.op.responses)).toEqual(['200', '400', '409']);
    expect(exported(open({ path: '/all', method: 'PUT', action: 'updateAll', reply: 'success' })).response).toEqual({ $ref: '#/components/schemas/Success' });
  });

  it('gives them TypeScript types', () => {
    const types = generateTypes(parseBackend(alerts([open({ path: '/topics', method: 'GET', action: 'values', field: 'topic' }), open({ path: '/unread', method: 'GET', action: 'count', countName: 'unread' })])));
    expect(types).toContain('Response = string[];');
    expect(types).toMatch(/Response \{\n {2}unread: number;/);
  });
});

it('N4: the OpenAPI export of a cursor list names limit and before, and no other order', () => {
  const { op, response } = exported(open({ path: '/feed', method: 'GET', action: 'list', listShape: 'cursor', hiddenFields: ['topic'] }), { invalidStatus: 422 });
  const names = op.parameters?.map((parameter) => parameter.name) ?? [];
  expect(names.slice(0, 3)).toEqual(['limit', 'before', 'q']);
  expect(names).toContain('read');
  for (const name of ['skip', 'page', 'pageSize', 'sort', 'topic']) expect(names).not.toContain(name);
  expect(op.parameters?.[0]?.schema).toEqual({ type: 'integer', minimum: 1, maximum: 100, default: 30 });
  expect(response).toMatchObject({ properties: { alerts: { type: 'array' }, next: { oneOf: [{ type: 'integer' }, { type: 'null' }] } }, required: ['alerts', 'next'] });
  expect(Object.keys(op.responses)).toEqual(['200', '422']);
});

describe('N7: the OpenAPI export says what a table route really sends and takes', () => {
  const list = { path: '/alerts', method: 'GET', action: 'list' };

  it('leaves the hidden fields out of the response', () => {
    const { response } = exported(open({ ...list, hiddenFields: ['title'] })) as { response: { properties: { alerts: { items: { properties: object; required: string[] } } } } };
    expect(Object.keys(response.properties.alerts.items.properties)).not.toContain('title');
    expect(response.properties.alerts.items.required).toEqual(['id', 'read']);
    // Without hidden fields the row keeps its own name.
    expect(exported(open(list)).response).toMatchObject({ properties: { alerts: { items: { $ref: '#/components/schemas/Alerts' } } } });
  });

  it('never asks for the owner, which the sign-in gives', () => {
    const { body } = exported(mine({ path: '/alerts', method: 'POST', action: 'create' }));
    expect(Object.keys(body?.properties as object)).not.toContain('owner');
    expect(body?.required).toEqual(['title']);
  });

  it('asks for no field on a PATCH, which changes only what it gets', () => {
    const { body } = exported(open({ ...update, method: 'PATCH' }));
    expect(body).toMatchObject({ properties: { title: { type: 'string' } } });
    expect(body).not.toHaveProperty('required');
    expect(exported(open({ ...update, method: 'PUT' })).body).toEqual({ $ref: '#/components/schemas/AlertsInput' });
  });

  it('names the marks of a deleted row only when the route adds them', () => {
    const remove = { path: '/alerts/:id', method: 'DELETE', action: 'delete' };
    expect(exported(open(remove)).response).toMatchObject({ allOf: [{ $ref: '#/components/schemas/Alerts' }, { properties: { isDeleted: { const: true }, deletedOn: { type: 'string' } }, required: ['isDeleted', 'deletedOn'] }] });
    expect(exported(open({ ...remove, deleteMarkers: false })).response).toEqual({ $ref: '#/components/schemas/Alerts' });
  });

  it('names both ways to sort, and gives a field with the name of a setting no filter', () => {
    const { op } = exported(open(list), { collections: [{ name: 'alerts', fields: [{ name: 'order', type: 'number' }, { name: 'title', type: 'string' }] }] });
    const names = op.parameters?.map((parameter) => parameter.name) ?? [];
    expect(names).toEqual(['limit', 'skip', 'page', 'pageSize', 'sort', 'sortBy', 'order', 'q', 'title']);
    expect(op.parameters?.find((parameter) => parameter.name === 'order')?.schema).toEqual({ type: 'string', enum: ['asc', 'desc'] });
  });

  it('describes an empty json field once, so null fits it', () => {
    expect(exported(open(list)).document.components.schemas).toMatchObject({ Alerts: { properties: { meta: { description: 'Any JSON value.' } } } });
  });

  it('names the reply to a body that is not JSON, and to too many requests', () => {
    const patch = open({ ...update, method: 'PATCH' });
    expect(Object.keys(exported(patch, { invalidStatus: 422 }).op.responses)).toEqual(['200', '400', '404', '422']);
    const faults = { rateLimit: { requests: 5, perSeconds: 60 } };
    expect(exported(patch, { faults }).op.responses).toHaveProperty('429');
    expect(exported(open({ ...update, method: 'PATCH', faults: { rateLimit: null } }), { faults }).op.responses).not.toHaveProperty('429');
  });
});
