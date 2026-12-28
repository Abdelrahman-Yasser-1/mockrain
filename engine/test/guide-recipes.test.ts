import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

import { startBackend } from '../src/app.ts';
import { CSV_COLUMNS_MAX, CSV_ROWS_BYTES_MAX, DOCUMENT_PAGES_MAX, DOCUMENT_ROWS_MAX, DOCUMENT_TEXT_MAX, DOCUMENT_TITLE_MAX, FILE_BYTES_MAX, FILES_WAITING_MAX, IMAGE_PIXELS_MAX, IMAGE_SIDE_MAX, IMAGE_TEXT_MAX } from '../src/files/limits.ts';
import { presetDefinition } from '../src/folder.ts';
import { notificationRows } from '../src/mobile-app-data.ts';
import type { BackendInput } from '../src/schema.ts';

import { json, serve, stopAll } from './helpers.ts';

afterEach(stopAll);

type Endpoints = NonNullable<BackendInput['endpoints']>;
type Collection = NonNullable<BackendInput['collections']>[number];

/** The JSON examples of a guide page, as a person copies them. */
function examples(page: string): unknown[] {
  const text = readFileSync(new URL(`../../guide/${page}.md`, import.meta.url), 'utf8');
  return [...text.matchAll(/```json\n([\s\S]*?)```/g)].map((match) => JSON.parse(match[1] ?? '') as unknown);
}
const routes = (value: unknown): Endpoints => (Array.isArray(value) ? value : [value]) as Endpoints;

const LOGIN = { username: 'sam', password: 'sampass' };
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

/** A backend with a login route, two people and what a guide page adds. */
async function backendWith(endpoints: Endpoints, collections: Collection[] = []) {
  const definition: BackendInput = {
    name: 'guide',
    collections,
    auth: { seedUsers: [{ ...LOGIN, email: 'sam@example.com' }, { ...LOGIN, username: 'lee', email: 'lee@example.com' }] },
    endpoints: [{ id: 'login', type: 'auth', action: 'login', method: 'POST', path: '/auth/login' }, ...endpoints],
  };
  const running = await serve(definition, { adminListener: false });
  let url = running.url;
  const call = async (request: string, body?: unknown, token = ''): Promise<{ status: number; body: Record<string, unknown> }> => {
    const [method = '', path = ''] = request.split(' ');
    const response = await fetch(url + path, { method, headers: { 'content-type': 'application/json', ...(token === '' ? {} : { authorization: `Bearer ${token}` }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await json(response) };
  };
  const signIn = async (change: Partial<typeof LOGIN> = {}): Promise<string> => String((await call('POST /auth/login', { ...LOGIN, ...change })).body.accessToken);
  const restart = async (): Promise<() => Promise<void>> => {
    await running.backend.stop();
    const again = await startBackend(running.dir, { port: 0, host: '127.0.0.1', https: false, adminListener: false });
    url = `http://127.0.0.1:${String(again.port)}`;
    return () => again.stop();
  };
  return { url, call, signIn, restart };
}

describe('N7: the examples of the guide do what the page says', () => {
  it('a notifications screen', async () => {
    const table: Collection = {
      name: 'notifications',
      fields: [{ name: 'person', type: 'number' }, { name: 'title', type: 'string' }, { name: 'read', type: 'boolean', default: false }],
      seed: Array.from({ length: 25 }, (_, index) => ({ person: 1, title: `News ${String(index + 1)}` })),
    };
    const { call, signIn } = await backendWith(routes(examples('recipe-notifications')[0]), [table]);
    const token = await signIn();
    const first = (await call('GET /notifications?limit=20', undefined, token)).body as { notifications: { id: number }[]; next: number };
    expect(first.notifications[0]).toEqual({ id: 25, title: 'News 25', read: false });
    const last = (await call(`GET /notifications?limit=20&before=${String(first.next)}`, undefined, token)).body as typeof first;
    expect([first.notifications.length, last.notifications.length, last.next]).toEqual([20, 5, null]);
    expect((await call('GET /notifications/unread-count', undefined, token)).body).toEqual({ unread: 25 });
    expect((await call('POST /notifications/3/read', undefined, token)).body).toEqual({ success: true });
    expect((await call('GET /notifications/unread-count', undefined, token)).body).toEqual({ unread: 24 });
    expect((await call('POST /notifications/read-all', undefined, token)).body).toEqual({ success: true });
    expect((await call('GET /notifications/unread-count', undefined, token)).body).toEqual({ unread: 0 });
  });

  it('T17.N8: a fixed route that refuses a wrong body, and does not check a pattern', async () => {
    const route = examples('recipe-refuse-wrong-body')[0] as { request: { body: { properties: { message: Record<string, unknown> } } } };
    const { call } = await backendWith(routes(route));
    expect(await call('POST /messages', { topic: 'bug', message: 'Hi' })).toEqual({ status: 200, body: { success: true } });
    const refused = await call('POST /messages', { topic: 'order', message: '' });
    expect(refused.status).toBe(400);
    expect((refused.body.errors as { path: string }[]).map((problem) => problem.path)).toEqual(['body.topic', 'body.message']);
    route.request.body.properties.message.pattern = '^never$';
    const lenient = await backendWith(routes(route));
    expect((await lenient.call('POST /messages', { topic: 'bug', message: 'Hi' })).status).toBe(200);
  });

  it('X1-AC-11: images and documents in a response', async () => {
    const [photo] = examples('response-files');
    const text = readFileSync(new URL('../../guide/response-files.md', import.meta.url), 'utf8');
    const links = [...text.matchAll(/`(\{\{fake\.(?:image|document) [^`]+)`/g)].map((match) => match[1] ?? '');
    expect(links).toHaveLength(2);
    const { url, call } = await backendWith([...routes(photo), { id: 'links', type: 'static', method: 'GET', path: '/links/:id', body: Object.fromEntries(links.map((link, index) => [`link${String(index)}`, link])) }]);
    const image = async (path: string): Promise<Buffer> => {
      const response = await fetch(new URL(path, url));
      expect([response.status, response.headers.get('content-type')]).toEqual([200, 'image/png']);
      return Buffer.from(await response.arrayBuffer());
    };
    const mona = await image('/people/7/photo?name=Mona%20Haddad');
    expect([mona.readUInt32BE(16), mona.readUInt32BE(20)]).toEqual([256, 256]);
    expect(await image('/people/7/photo?name=Mona%20Haddad')).toEqual(mona);
    const { link0, link1 } = (await call('GET /links/7')).body as { link0: string; link1: string };
    expect((await image(link0)).readUInt32BE(16)).toBe(400);
    const pdf = async (path: string): Promise<string> => {
      const response = await fetch(new URL(path, url));
      expect([response.status, response.headers.get('content-type')]).toEqual([200, 'application/pdf']);
      return Buffer.from(await response.arrayBuffer()).toString('latin1');
    };
    expect(await pdf(link1)).toContain('/Count 3 ');
  });

  it('X1-AC-11: the limits on the page are those of the engine', () => {
    const page = readFileSync(new URL('../../guide/reference-response-files.md', import.meta.url), 'utf8');
    for (const limit of [IMAGE_SIDE_MAX, DOCUMENT_PAGES_MAX, DOCUMENT_ROWS_MAX, DOCUMENT_TEXT_MAX, FILE_BYTES_MAX]) expect(page).toContain(String(limit));
    expect(page).toContain(`${String(IMAGE_PIXELS_MAX / 1e6)} million in all`);
    expect(page).toContain(`${String(CSV_ROWS_BYTES_MAX / 1e6)} MB`);
    expect(page).toContain(`up to ${String(CSV_COLUMNS_MAX)} columns`);
    for (const limit of [IMAGE_TEXT_MAX, DOCUMENT_TITLE_MAX]) expect(page).toContain(`up to ${String(limit)} characters`);
    expect(page).toContain(`more than ${String(FILES_WAITING_MAX)} files wait`);
  });

  it('X1-AC-11: the fields of a file', async () => {
    const { url } = await backendWith(routes(examples('reference-response-files')[0]));
    /** The height and the width in the frame header of a JPEG. */
    const size = async (query: string): Promise<number[]> => {
      const bytes = Buffer.from(await (await fetch(`${url}/thumb${query}`)).arrayBuffer());
      const at = bytes.indexOf(Buffer.from([0xff, 0xc0, 0, 17]));
      return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
    };
    expect(await size('?w=90&h=60')).toEqual([90, 60]);
    expect(await size('?w=wide')).toEqual([800, 600]);
    expect(await size('?w=99999&h=10')).toEqual([8000, 10]);
  });

  it('X1-AC-11: a large download that is slow, stops and goes on', async () => {
    const text = readFileSync(new URL('../../guide/recipe-large-download.md', import.meta.url), 'utf8');
    /** The number that the page says to write in a field of the app. */
    const written = (field: string): number => Number(new RegExp(`rite \`?(\\d+)\`? in \\*\\*${field.replace(/[()]/g, '\\$&')}\\*\\*`).exec(text)?.[1]);
    expect(written('Exact size in bytes')).toBe(50_000_000);
    expect(text).toContain('With `{{query.bytes}}` your app chooses the size');
    // What the app saves for these fields: a document is a PDF, and a share of connections is a number from 0 to 1.
    const route = { id: 'big', type: 'static', method: 'GET', path: '/files/big', file: { format: 'pdf', bytes: '{{query.bytes}}' } };
    const network = { preset: 'custom', downloadKbps: written('Download (kbps, optional)') };
    const faults = { dropRate: written('Dropped connections (%)') / 100 };
    const { url } = await backendWith([route, { ...route, network, id: 'slow', path: '/files/slow' }, { ...route, faults, id: 'cut', path: '/files/cut' }] as Endpoints);
    const whole = await fetch(`${url}/files/big?bytes=50000000`);
    expect(whole.headers.get('content-length')).toBe('50000000');
    expect(whole.headers.get('content-disposition')).toContain('attachment; filename="document.pdf"');
    const bytes = Buffer.from(await whole.arrayBuffer());
    expect(bytes.length).toBe(50_000_000);
    const rest = await fetch(`${url}/files/big?bytes=50000000`, { headers: { range: 'bytes=25000000-' } });
    expect(rest.status).toBe(206);
    expect(Buffer.from(await rest.arrayBuffer()).equals(bytes.subarray(25_000_000))).toBe(true);
    // 8,000 kilobits are 1 MB for each second, so half a megabyte takes about half a second.
    const from = performance.now();
    await (await fetch(`${url}/files/slow?bytes=500000`)).arrayBuffer();
    expect(performance.now() - from).toBeGreaterThan(300);
    await expect(fetch(`${url}/files/cut?bytes=500000`).then((response) => response.arrayBuffer())).rejects.toThrow();
  }, 30_000);

  it('settings for each person', async () => {
    const [table, endpoints] = examples('recipe-person-settings');
    const { call, signIn, restart } = await backendWith(routes(endpoints), [table as Collection]);
    const sam = await signIn();
    expect((await call('GET /settings')).status).toBe(401);
    expect((await call('PUT /settings', { news: false })).status).toBe(401);
    expect((await call('GET /settings', undefined, sam)).body).toEqual({ news: true });
    expect((await call('PUT /settings', { news: false }, sam)).body).toEqual({ news: false });
    expect((await call('GET /settings', undefined, await signIn({ username: 'lee' }))).body).toEqual({ news: true });
    const stop = await restart();
    try {
      expect((await call('GET /settings', undefined, await signIn())).body).toEqual({ news: false });
    } finally {
      await stop();
    }
  });

  it('a new password with a code', async () => {
    const { call, signIn } = await backendWith(routes(examples('recipe-reset-password')[0]));
    const old = await signIn();
    const reset = { email: 'sam@example.com', code: '123456', password: 'newpass1' };
    expect((await call('POST /auth/forgot-password', { email: 'nobody@example.com' })).body).toEqual({ success: true });
    expect((await call('POST /auth/forgot-password', { email: reset.email })).body).toEqual({ success: true });
    expect((await call('POST /auth/reset-password', { ...reset, code: '111111' })).body).toEqual({ success: false });
    expect((await call('POST /auth/reset-password', reset)).body).toEqual({ success: true });
    expect((await call('POST /auth/reset-password', reset)).body).toEqual({ success: false });
    expect(await signIn()).toBe('undefined');
    const token = await signIn({ password: reset.password });
    expect(token).not.toBe('undefined');
    expect(token).not.toBe(old);
  });

  it('deleting an account', async () => {
    const notes: Collection = { name: 'notes', fields: [{ name: 'owner', type: 'number' }], seed: [{ owner: 1 }, { owner: 2 }] };
    const list: Endpoints = [
      { id: 'mine', type: 'crud', collection: 'notes', action: 'list', auth: 'bearer', ownerField: 'owner', method: 'GET', path: '/mine' },
      { id: 'all', type: 'crud', collection: 'notes', action: 'list', method: 'GET', path: '/all' },
    ];
    const { call, signIn, restart } = await backendWith([...routes(examples('recipe-delete-account')[0]), ...list], [notes]);
    const token = await signIn();
    const wrong = await call('POST /auth/delete-account', { password: 'wrong' }, token);
    expect(wrong).toMatchObject({ status: 400, body: { errors: [{ path: 'body.password' }] } });
    expect((await call('GET /all')).body.total).toBe(2);
    expect((await call('POST /auth/delete-account', { password: LOGIN.password }, token)).body).toEqual({ success: true });
    expect((await call('GET /mine', undefined, token)).status).toBe(401);
    expect((await call('GET /all')).body.notes).toEqual([expect.objectContaining({ owner: 2 })]);
    const stop = await restart();
    try {
      expect(await signIn()).toBe('undefined');
    } finally {
      await stop();
    }
  });

  it('a profile photo, with the routes of the Profile photo page', async () => {
    const { url, call, signIn } = await backendWith(routes(examples('reference-account-photo')[0]));
    const token = await signIn();
    const put = async (data: unknown): Promise<string> => String((await call('PUT /auth/me/photo', { data }, token)).body.image);
    const first = await put(PIXEL);
    expect(first.startsWith(url)).toBe(true);
    expect((await fetch(first)).headers.get('content-type')).toBe('image/png');
    const second = await put(PIXEL);
    expect(second).not.toBe(first);
    expect((await fetch(first)).status).toBe(404);
    expect(await put(null)).toBe('');
    expect((await call('PUT /auth/me/photo', { data: 'hello' }, token)).body).toMatchObject({ errors: [{ path: 'body.data' }] });
  });

  it('the steps work on the Mobile app preset too, with its own person', async () => {
    const page = (name: string): string => readFileSync(new URL(`../../guide/${name}.md`, import.meta.url), 'utf8');
    const preset = presetDefinition('guide', 'mobile-app');
    const person = preset.auth?.seedUsers?.[0];
    const { url } = await serve(
      { ...preset, collections: preset.collections?.map((table) => ({ ...table, seed: table.name === 'notifications' ? notificationRows() : [] })) },
      { adminListener: false },
    );
    const call = async (request: string, body?: unknown, token = ''): Promise<Record<string, unknown>> => {
      const [method = '', path = ''] = request.split(' ');
      return json(await fetch(url + path, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }));
    };
    const token = String((await call('POST /auth/login', { username: person?.username, password: person?.password })).accessToken);

    // Not every notification is unread here, so the page must not name a fixed id.
    expect(page('recipe-notifications')).not.toMatch(/notifications\/\d+\/read/);
    const rows = (await call('GET /notifications?limit=20', undefined, token)).notifications as { id: number; read: boolean }[];
    const before = Number((await call('GET /notifications/unread-count', undefined, token)).unread);
    await call(`POST /notifications/${String(rows.find((row) => !row.read)?.id)}/read`, undefined, token);
    expect((await call('GET /notifications/unread-count', undefined, token)).unread).toBe(before - 1);

    // The page names the address of the preset's person, because a code for anyone else never works.
    expect(page('recipe-reset-password')).toContain(String(person?.email));
    await call('POST /auth/forgot-password', { email: person?.email });
    expect(await call('POST /auth/reset-password', { email: person?.email, code: '123456', password: 'newpass1' })).toEqual({ success: true });
  });
});
