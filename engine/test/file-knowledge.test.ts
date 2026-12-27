import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, describe, expect, it } from 'vitest';

import { buildPostmanCollection } from '../src/export/postman.ts';
import { readOrCreateToken } from '../src/mcp/home.ts';
import { SETTINGS_FILE } from '../src/mcp/permissions.ts';
import { buildOpenApi } from '../src/openapi.ts';
import { BackendSchema, type BackendInput } from '../src/schema.ts';
import { generateTypes } from '../src/types-gen.ts';

import { json, serve, stopAll, tempDir } from './helpers.ts';

afterEach(stopAll);

const FILES: BackendInput = {
  name: 'files',
  https: false,
  responses: { success: { ok: true, data: '{{body}}' } },
  collections: [{ name: 'rows', fields: [{ name: 'title', type: 'string' }] }],
  endpoints: [
    { id: 'photo', type: 'static', method: 'GET', path: '/photo', file: { format: 'png', width: 40, height: 30 }, scenarios: { drawn: { file: { format: 'svg' } }, gone: { status: 410, file: { format: 'jpeg' } }, broken: { status: 500, body: { no: true } } } },
    { id: 'rows', type: 'crud', action: 'list', collection: 'rows', method: 'GET', path: '/rows', scenarios: { photo: { file: { format: 'png' } } } },
  ],
};
const definition = BackendSchema.parse(FILES);

describe('X1-AC-10: what describes a backend knows its files', () => {
  it('X1-AC-10: OpenAPI has the real type of each file, outside the success wrapper', () => {
    const paths = buildOpenApi(definition).paths as Record<string, { get: { responses: Record<string, { content: Record<string, unknown> }> } }>;
    const photo = paths['/photo']?.get.responses;
    const binary = { schema: { type: 'string', format: 'binary' } };
    expect(photo?.['200']?.content).toEqual({ 'image/png': binary, 'image/svg+xml': binary });
    expect(photo?.['410']?.content).toEqual({ 'image/jpeg': binary });
    expect(Object.keys(photo?.['500']?.content ?? {})).toEqual(['application/problem+json']);
    expect(Object.keys(paths['/rows']?.get.responses['200']?.content ?? {})).toEqual(['application/json', 'image/png']);
  });

  it('X1-AC-10: the types say that a file is a Blob', () => {
    expect(generateTypes(definition)).toContain('export type PhotoResponse = Blob;');
  });

  it('X1-AC-10: the Postman export names the type and keeps no bytes', () => {
    const saved: { name: string; code: number; header: unknown; body: string }[] = [];
    const walk = (items: { item?: never[]; response?: typeof saved }[]): void => items.forEach((item) => (item.item === undefined ? saved.push(...(item.response ?? [])) : walk(item.item)));
    walk(buildPostmanCollection(definition, { baseUrl: 'http://localhost:4000' }).item as never[]);
    expect(saved.find((response) => response.name === 'gone')).toMatchObject({ code: 410, header: [{ key: 'Content-Type', value: 'image/jpeg' }], body: '' });
    expect(saved.find((response) => response.name === 'photo')).toMatchObject({ code: 200, header: [{ key: 'Content-Type', value: 'image/png' }], body: '' });
  });

  it('X1-AC-10: a snapshot brings the file back', async () => {
    const { backend, url } = await serve(FILES);
    const before = Buffer.from(await (await fetch(`${url}/photo`)).arrayBuffer());
    const admin = (method: string, path: string, body?: unknown): Promise<Response> =>
      fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin${path}`, { method, headers: { authorization: `Bearer ${backend.admin.token}`, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const { id } = (await json(await admin('POST', '/snapshots', { name: 'files' }))) as { id: string };
    await backend.manager.edit((draft) => {
      draft.endpoints = [];
    });
    expect((await fetch(`${url}/photo`)).status).toBe(404);
    expect((await admin('POST', `/snapshots/${id}/restore`)).status).toBe(200);
    expect(Buffer.from(await (await fetch(`${url}/photo`)).arrayBuffer())).toEqual(before);
  });

  it('X1-AC-10: a copied definition gives the same file', async () => {
    const first = await serve(FILES);
    const copy = await serve(JSON.parse(readFileSync(join(first.dir, 'backend.json'), 'utf8')) as BackendInput);
    const bytes = async (url: string): Promise<Buffer> => Buffer.from(await (await fetch(`${url}/photo`)).arrayBuffer());
    expect(await bytes(copy.url)).toEqual(await bytes(first.url));
  });
});

describe('X1-AC-1: the MCP tools', () => {
  async function client(): Promise<{ call: (name: string, args: Record<string, unknown>) => Promise<string>; url: string }> {
    const home = tempDir();
    writeFileSync(join(home, SETTINGS_FILE), JSON.stringify({ profile: 'full' }));
    const { backend, url } = await serve({ name: 'mcp', https: false }, { mcp: { dir: home } });
    const mcp = new Client({ name: 'mcp-test', version: '1.0.0' });
    await mcp.connect(new StreamableHTTPClientTransport(new URL(backend.mcp?.url ?? ''), { requestInit: { headers: { authorization: `Bearer ${readOrCreateToken(home)}` } } }));
    return { url, call: async (name, args) => JSON.stringify(((await mcp.callTool({ name, arguments: args })) as { content: { text: string }[] }).content) };
  }

  it('X1-AC-1: add a route with a file, refuse one that also has a body, and explain the field', async () => {
    const { call, url } = await client();
    const endpoint = { id: 'pic', type: 'static', method: 'GET', path: '/pic', file: { format: 'png', width: 20, height: 10 } };
    expect(await call('create_endpoint', { endpoint: { ...endpoint, body: { a: 1 } }, dry_run: true })).toContain('not valid');
    await call('create_endpoint', { endpoint });
    expect((await fetch(`${url}/pic`)).headers.get('content-type')).toBe('image/png');
    await call('update_endpoint', { id: 'pic', changes: { file: null, body: { a: 1 } } });
    expect(await json(await fetch(`${url}/pic`))).toEqual({ a: 1 });
    await call('update_endpoint', { id: 'pic', changes: { file: { format: 'jpeg' }, body: null } });
    expect((await fetch(`${url}/pic`)).headers.get('content-type')).toBe('image/jpeg');
    const docs = await call('get_docs', { topic: 'endpoints', endpoint_type: 'static' });
    for (const word of ['file', 'each-request', 'initials']) expect(docs).toContain(word);
  });
});
