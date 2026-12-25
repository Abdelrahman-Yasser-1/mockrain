import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readOrCreateToken } from '../src/mcp/home.ts';
import { SETTINGS_FILE } from '../src/mcp/permissions.ts';
import { AUTH_ACTIONS, CRUD_ACTIONS } from '../src/schema.ts';

import { json, serve, stopAll, tempDir } from './helpers.ts';

interface Answer {
  isError: boolean;
  summary: string;
  data?: unknown;
}
let client: Client;
let url = '';
let token = '';

async function tool(name: string, args: Record<string, unknown> = {}): Promise<Answer> {
  const result = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
  const text = result.content[0]?.text ?? '';
  return { isError: result.isError === true, ...(text.startsWith('{') ? (JSON.parse(text) as Omit<Answer, 'isError'>) : { summary: text }) };
}
/** Calls a tool that has to work. */
async function make(name: string, args: Record<string, unknown>): Promise<unknown> {
  const answer = await tool(name, args);
  expect(answer.isError, answer.summary).toBe(false);
  return answer.data;
}
const route = (endpoint: Record<string, unknown>): Promise<unknown> => make('create_endpoint', { endpoint });
const mine = { type: 'crud', collection: 'alerts', auth: 'bearer', ownerField: 'person' };

async function send(request: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const [method = '', path = ''] = request.split(' ');
  const response = await fetch(url + path, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  return { status: response.status, body: await json(response) };
}

// One agent with the Standard profile, on a backend with nothing in it.
beforeAll(async () => {
  const home = tempDir();
  writeFileSync(join(home, SETTINGS_FILE), JSON.stringify({ profile: 'standard' }));
  const { backend, url: address } = await serve({ name: 'empty', https: false }, { mcp: { dir: home } });
  url = address;
  client = new Client({ name: 'agent', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(backend.mcp?.url ?? ''), { requestInit: { headers: { authorization: `Bearer ${readOrCreateToken(home)}` } } }));
  const user = (await make('create_app_user', { username: 'river', password: 'pass1234', profile: { email: 'river@example.test' } })) as { id: number };
  token = ((await make('issue_token', { user: user.id })) as { accessToken: string }).accessToken;
  await make('create_collection', {
    collection: { name: 'alerts', fields: [{ name: 'person', type: 'number', required: true }, { name: 'title', type: 'string', required: true }], seed: ['One', 'Two', 'Three'].map((title) => ({ person: user.id, title })) },
  });
  await make('add_collection_field', { collection: 'alerts', field: { name: 'read', type: 'boolean', required: true, default: false } });
});
afterAll(async () => {
  await client.close();
  await stopAll();
});

describe('N7: an agent makes each ability with the MCP tools alone', () => {
  it('a list with pages, a count, marking one and all as read, and a plain reply', async () => {
    await route({ ...mine, id: 'alerts.list', action: 'list', listShape: 'cursor', method: 'GET', path: '/alerts', hiddenFields: ['person'] });
    await route({ ...mine, id: 'alerts.unread', action: 'count', countName: 'unread', where: { read: false }, method: 'GET', path: '/alerts/unread' });
    await route({ ...mine, id: 'alerts.read', action: 'update', set: { read: true }, reply: 'success', method: 'POST', path: '/alerts/:id/read' });
    await route({ ...mine, id: 'alerts.readAll', action: 'updateAll', set: { read: true }, method: 'POST', path: '/alerts/read-all' });
    expect((await send('GET /alerts?limit=2')).body).toEqual({ alerts: [{ id: 3, title: 'Three', read: false }, { id: 2, title: 'Two', read: false }], next: 2 });
    expect((await send('POST /alerts/3/read')).body).toEqual({ success: true });
    expect((await send('GET /alerts/unread')).body).toEqual({ unread: 2 });
    expect((await send('POST /alerts/read-all')).body).toEqual({ updated: 3 });
  });

  it('one settings row for each person', async () => {
    await make('create_collection', { collection: { name: 'settings', fields: [{ name: 'person', type: 'number', unique: true }, { name: 'news', type: 'boolean', required: true, default: true }] } });
    const single = { type: 'crud', collection: 'settings', auth: 'bearer', ownerField: 'person', single: true, path: '/settings' };
    await route({ ...single, id: 'settings.get', action: 'get', method: 'GET' });
    await route({ ...single, id: 'settings.save', action: 'update', method: 'PUT' });
    expect((await send('GET /settings')).body).toEqual({ news: true });
    expect((await send('PUT /settings', { news: false })).body).toEqual({ news: false });
  });

  it('the values of a field, and a PUT that changes only what it gets', async () => {
    await route({ type: 'crud', collection: 'alerts', id: 'alerts.titles', action: 'values', field: 'title', method: 'GET', path: '/titles' });
    await route({ type: 'crud', collection: 'alerts', id: 'alerts.edit', action: 'update', partial: true, method: 'PUT', path: '/alerts/:id' });
    expect((await send('PUT /alerts/1', { title: 'Uno' })).body).toMatchObject({ title: 'Uno', read: true });
    expect((await send('GET /titles')).body).toEqual(['Three', 'Two', 'Uno']);
  });

  it('a code, a new password, a photo and closing the account, with the statuses the app expects', async () => {
    await route({ id: 'login', type: 'auth', action: 'login', method: 'POST', path: '/login' });
    await route({ id: 'forgot', type: 'auth', action: 'forgotPassword', method: 'POST', path: '/forgot' });
    await route({ id: 'reset', type: 'auth', action: 'resetPassword', method: 'POST', path: '/reset' });
    await route({ id: 'file', type: 'download', method: 'GET', path: '/media/:id' });
    await route({ id: 'photo', type: 'auth', auth: 'bearer', action: 'photo', method: 'PUT', path: '/me/photo' });
    await route({ id: 'close', type: 'auth', auth: 'bearer', action: 'deleteMe', method: 'POST', path: '/me/close' });
    expect(await make('set_error_status', { invalid_status: 422, login_failure_status: 401 })).toEqual({ invalid_status: 422, login_failure_status: 401 });
    expect((await send('POST /login', { username: 'river', password: 'nope' })).status).toBe(401);
    expect((await send('POST /reset', {})).status).toBe(422);
    await send('POST /forgot', { email: 'river@example.test' });
    expect((await send('POST /reset', { email: 'river@example.test', code: '123456', password: 'newpass1' })).body).toEqual({ success: true });
    token = String((await send('POST /login', { username: 'river', password: 'newpass1' })).body.accessToken);
    expect((await send('PUT /me/photo', { data: '/9j/' })).body.image).toContain('/media/');
    expect((await send('POST /me/close', { password: 'newpass1' })).body).toEqual({ success: true });
    // One that is left out keeps its value, and null goes back to the default.
    expect(await make('set_error_status', { login_failure_status: null })).toEqual({ invalid_status: 422, login_failure_status: null });
    expect((await send('POST /login', { username: 'river', password: 'nope' })).status).toBe(400);
  });

  it('content in English and Arabic', async () => {
    await make('create_content_type', { content_type: { name: 'help', localized: true, fields: [{ name: 'title', type: 'string', required: true }] } });
    const entry = (await make('upsert_entry', { type: 'help', slug: 'start', values: { en: { title: 'Start' }, ar: { title: 'البداية' } } })) as { id: number };
    await make('publish_entry', { id: entry.id });
    expect((await send('GET /content/help/start?locale=ar')).body).toMatchObject({ dir: 'rtl', fields: { title: 'البداية' } });
  });
});

describe('N7: the tools tell an agent about the abilities', () => {
  it('names every table and account action in plain words where an endpoint is made', async () => {
    const { tools } = await client.listTools();
    const about = tools.find((candidate) => candidate.name === 'create_endpoint')?.description ?? '';
    for (const word of ['cursor', 'values', 'count', 'updateAll', 'partial', 'where', 'set', 'single', 'reply', 'resetPassword', 'updateMe', 'deleteMe', 'photo']) expect(about).toContain(word);
  });

  it('explains every action in get_docs', async () => {
    const actionOf = async (type: string): Promise<string> => ((await make('get_docs', { topic: 'endpoints', endpoint_type: type })) as { properties: { action: { description?: string } } }).properties.action.description ?? '';
    for (const action of AUTH_ACTIONS) expect(await actionOf('auth')).toContain(`\`${action}\``);
    for (const action of CRUD_ACTIONS) expect(await actionOf('crud')).toContain(`\`${action}\``);
  });

  it('lists the type and the action of each endpoint', async () => {
    expect(await make('list_endpoints', {})).toContainEqual(expect.objectContaining({ id: 'alerts.unread', type: 'crud', action: 'count' }));
  });

  it('a dry run finds settings that do not fit together, and saves nothing', async () => {
    const endpoint = { ...mine, id: 'alerts.wrong', action: 'values', method: 'GET', path: '/wrong' };
    const checked = await tool('create_endpoint', { endpoint, dry_run: true });
    expect(checked.data).toEqual({ valid: false, problems: ['field: A "values" route needs "field": the field whose values it lists.'] });
    const changed = await tool('update_endpoint', { id: 'alerts.titles', changes: { field: 'nope' }, dry_run: true });
    expect(changed.data).toMatchObject({ valid: false, problems: ['field: Collection "alerts" has no field "nope".'] });
    expect((await tool('create_endpoint', { endpoint: { ...endpoint, field: 'title' }, dry_run: true })).data).toEqual({ valid: true, problems: [] });
    expect(JSON.stringify(await make('list_endpoints', {}))).not.toContain('alerts.wrong');
  });

  it('refuses a table, a field or a content type that is not valid, and says why', async () => {
    expect((await tool('create_collection', { collection: { name: 'bad', fields: [{ name: 'a', type: 'text' }] } })).summary).toContain('fields.0.type');
    expect((await tool('add_collection_field', { collection: 'nope', field: { name: 'a', type: 'string' } })).summary).toContain('nope');
    expect((await tool('create_content_type', { content_type: { name: 'help' } })).summary).toContain('Duplicate content type');
    expect((await tool('set_error_status', {})).summary).toContain('Send invalid_status, login_failure_status or both.');
  });
});
