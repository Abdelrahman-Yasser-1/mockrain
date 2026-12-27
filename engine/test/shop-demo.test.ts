import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { startBackend, type RunningBackend } from '../src/app.ts';
import { demoProducts, SHOP_DEMO_PRESET } from '../src/demo-preset.ts';
import { createBackend, presetDefinition } from '../src/folder.ts';
import { parseBackend } from '../src/schema.ts';

import { tempDir } from './helpers.ts';

const started: RunningBackend[] = [];
afterEach(async () => {
  await Promise.all(started.splice(0).map((backend) => backend.stop()));
});

async function demo(): Promise<{ dir: string; api: string; admin: (method: string, path: string, body?: unknown) => Promise<Record<string, unknown>> }> {
  const dir = join(tempDir(), 'shop');
  createBackend(dir, { name: 'Shop API demo', preset: SHOP_DEMO_PRESET });
  const backend = await startBackend(dir, { port: 0, host: '127.0.0.1', https: false, watch: false });
  started.push(backend);
  const admin = async (method: string, path: string, body?: unknown): Promise<Record<string, unknown>> => {
    const response = await fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin${path}`, {
      method,
      headers: { authorization: `Bearer ${backend.admin.token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return (await response.json()) as Record<string, unknown>;
  };
  return { dir, api: `http://127.0.0.1:${String(backend.port)}/api/v1`, admin };
}

const post = (url: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

describe('Shop API demo preset', () => {
  it('AC-11: has every feature the sample project shows, in a definition that parses', () => {
    const backend = parseBackend(presetDefinition('Shop API demo', SHOP_DEMO_PRESET), 'demo');
    const types = new Set(backend.endpoints.map((endpoint) => endpoint.type));
    for (const type of ['crud', 'auth', 'handler', 'upload', 'download', 'sse', 'websocket', 'graphql']) expect(types).toContain(type);
    const list = backend.endpoints.find((endpoint) => endpoint.id === 'products.list');
    expect(Object.keys(list?.scenarios ?? {})).toEqual(['empty', 'unauthorized', 'server-error', 'slow']);
    expect(backend.collections.map((collection) => collection.name)).toEqual(['categories', 'products', 'orders']);
    expect(backend.auth.seedUsers.map((user) => user.username)).toEqual(['sam']);
    expect(backend.content.locales).toEqual(['en', 'ar']);
    expect(backend.webhooks).toMatchObject([{ id: 'order-created', enabled: false }]);
    expect(backend.proxy).toMatchObject({ enabled: false });
    expect(demoProducts()).toHaveLength(20);
  });

  it('AC-11: writes the seed, the handler, a request collection with checks and two environments', () => {
    const dir = join(tempDir(), 'shop');
    createBackend(dir, { name: 'Shop API demo', preset: SHOP_DEMO_PRESET });
    for (const file of ['seed/products.json', 'handlers/cart-quote.js', 'environments/Staging.json', 'environments/Production.json']) expect(existsSync(join(dir, file))).toBe(true);
    const signIn = JSON.parse(readFileSync(join(dir, 'requests/Shop API/1 Sign in.json'), 'utf8')) as { checks: unknown[]; extract: unknown[] };
    expect(signIn.checks.length).toBeGreaterThan(0);
    expect(signIn.extract).toEqual([{ variable: 'token', source: 'json', path: 'accessToken' }]);
  });

  it('AC-11: answers with its scenarios, handler, content and GraphQL', async () => {
    const { api } = await demo();
    const list = (await (await fetch(`${api}/products`)).json()) as { total: number };
    expect(list.total).toBe(20);
    expect(await (await fetch(`${api}/products?q=nothing`)).json()).toMatchObject({ total: 0 });
    expect((await fetch(`${api}/products`, { headers: { 'x-mockrain-scenario': 'server-error' } })).status).toBe(500);
    expect((await fetch(`${api}/products`, { headers: { 'x-mockrain-scenario': 'unauthorized' } })).status).toBe(401);
    expect(await (await post(`${api}/cart/quote`, { items: [{ productId: 1, quantity: 2 }] })).json()).toMatchObject({ subtotal: 28, shipping: 7, total: 35 });
    expect((await post(`${api}/cart/quote`, { items: [{ productId: 999 }] })).status).toBe(404);
    expect(await (await post(`${api}/graphql`, { query: '{ storeName }' })).json()).toEqual({ data: { storeName: 'Shop API demo' } });
    const ar = (await (await fetch(`${api}/content/banner?locale=ar`)).json()) as { items: { fields: { title: string } }[] };
    expect(ar.items[0]?.fields.title).toBe('تخفيضات الصيف');
  });

  it('X1-AC-1: gives each product a picture of its own', async () => {
    const { api } = await demo();
    const image = async (path: string): Promise<Buffer> => {
      const response = await fetch(`${api}/products/${path}`);
      expect(response.headers.get('content-type')).toBe('image/png');
      return Buffer.from(await response.arrayBuffer());
    };
    const first = await image('1/image');
    expect(await image('1/image')).toEqual(first);
    expect(await image('2/image')).not.toEqual(first);
    expect(await image('1/image?text=Sale')).not.toEqual(first);
  });

  it('X1-AC-3: gives each order an invoice as a PDF, to a person who is signed in', async () => {
    const { api } = await demo();
    expect((await fetch(`${api}/orders/7/invoice`)).status).toBe(401);
    const { accessToken } = (await (await post(`${api}/auth/login`, { username: 'sam', password: 'sampass' })).json()) as { accessToken: string };
    const invoice = async (id: number): Promise<Response> => fetch(`${api}/orders/${String(id)}/invoice`, { headers: { authorization: `Bearer ${accessToken}` } });
    const response = await invoice(7);
    expect([response.status, response.headers.get('content-type')]).toEqual([200, 'application/pdf']);
    expect(response.headers.get('content-disposition')).toContain('filename="invoice-7.pdf"');
    const file = Buffer.from(await response.arrayBuffer()).toString('latin1');
    expect(file).toContain(Buffer.from('Invoice 7').toString('hex').toUpperCase());
    expect(await (await invoice(7)).text()).toBe(await (await invoice(7)).text());
  });

  it('AC-11: its saved collection runs green against the backend itself', async () => {
    const { admin } = await demo();
    const report = await admin('POST', '/runner/run', { collection: 'Shop API', environment: 'Local' });
    expect(report).toMatchObject({ total: 5, failed: 0, passed: 5 });
    const environments = (await admin('GET', '/runner/environments')) as { environments: { name: string }[] };
    expect(environments.environments.map((environment) => environment.name)).toEqual(['Local', 'Production', 'Staging']);
  });
});
