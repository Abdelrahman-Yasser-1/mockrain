import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { startBackend, type RunningBackend } from '../src/app.ts';
import { crudEndpoints } from '../src/folder.ts';
import type { BackendInput } from '../src/schema.ts';
import type { SeedReset, SnapshotInfo, SnapshotRestore } from '../src/shared/admin-api.ts';
import { MAX_AUTOMATIC_SNAPSHOTS } from '../src/snapshots.ts';

import { alerts, mine } from './crud-helpers.ts';
import { serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const seed = [{ title: 'Buy milk' }, { title: 'Walk the dog' }];

const definition = (): BackendInput => ({
  name: 'todo',
  collections: [{ name: 'todos', fields: [{ name: 'title', type: 'string', required: true }], seed: 'todos.json' }],
  endpoints: [...crudEndpoints('todos', { basePath: '/todos' }), { id: 'login', type: 'auth', action: 'login', method: 'POST', path: '/auth/login' }] as BackendInput['endpoints'],
  auth: { seedUsers: [{ username: 'emilys', password: 'emilyspass' }] },
});

async function setup(input = definition()): Promise<{ dir: string; backend: RunningBackend; admin: (method: string, path: string, body?: unknown) => Promise<Response> }> {
  // The seed file has to exist before the first start, so the backend is served from a folder written here.
  const served = await serve({ name: 'empty' }, { watch: false });
  const { dir, backend } = served;
  mkdirSync(join(dir, 'seed'), { recursive: true });
  writeFileSync(join(dir, 'seed', 'todos.json'), JSON.stringify(seed));
  await backend.manager.commit(input);
  const admin = (method: string, path: string, body?: unknown): Promise<Response> =>
    fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin${path}`, {
      method,
      headers: { authorization: `Bearer ${backend.admin.token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { dir, backend, admin };
}

const titles = (backend: RunningBackend): string[] => backend.engine.store.list('todos').rows.map((row) => String(row.title));
const usernames = (backend: RunningBackend): string[] => backend.engine.auth.accounts.list({ limit: 50 }).users.map((user) => user.username ?? '');
const save = async (admin: (method: string, path: string, body?: unknown) => Promise<Response>, name: string): Promise<SnapshotInfo> => {
  const response = await admin('POST', '/snapshots', { name });
  expect(response.status).toBe(201);
  return (await response.json()) as SnapshotInfo;
};

describe('named snapshots', () => {
  it('saves a snapshot under a name and lists it, newest first', async () => {
    const { dir, admin } = await setup();
    const first = await save(admin, '  Before checkout demo  ');
    expect(first).toMatchObject({ name: 'Before checkout demo', automatic: false });
    expect(first.id).toMatch(/^\d{8}T\d{6}Z-[0-9a-f]{6}$/);
    expect(first.bytes).toBeGreaterThan(0);
    const second = await save(admin, 'Second');
    const listed = (await (await admin('GET', '/snapshots')).json()) as { snapshots: SnapshotInfo[] };
    expect(listed.snapshots.map((info) => info.id)).toEqual([second.id, first.id]);
    expect(readdirSync(join(dir, '.data', 'snapshots')).sort()).toEqual([`${first.id}.json`, `${first.id}.zip`, `${second.id}.json`, `${second.id}.zip`].sort());
  });

  it('refuses a missing, empty, long or control-character name', async () => {
    const { admin } = await setup();
    for (const body of [{}, { name: 3 }, { name: '   ' }, { name: 'x'.repeat(101) }, { name: 'a\nb' }]) expect((await admin('POST', '/snapshots', body)).status).toBe(400);
    expect(((await (await admin('GET', '/snapshots')).json()) as { snapshots: unknown[] }).snapshots).toEqual([]);
  });

  it('restores data, users, files, the definition and seed files, after saving the current state', async () => {
    const { dir, backend, admin } = await setup();
    const media = await backend.engine.media.save(Readable.from([Buffer.from('first file')]), { name: 'a.txt', declaredType: 'text/plain', uploadedBy: undefined, maxBytes: 1024 });
    const snapshot = await save(admin, 'Clean');

    // Change everything a snapshot holds.
    backend.engine.store.insert('todos', { title: 'Extra' });
    backend.engine.store.remove('todos', 1);
    expect((await admin('POST', '/users', { username: 'newbie', password: 'secret-pass' })).status).toBe(201);
    const later = await backend.engine.media.save(Readable.from([Buffer.from('second file')]), { name: 'b.txt', declaredType: 'text/plain', uploadedBy: undefined, maxBytes: 1024 });
    await backend.manager.edit((draft) => {
      draft.collections = [...(draft.collections ?? []), { name: 'notes', fields: [{ name: 'text', type: 'string' }] }];
    });
    writeFileSync(join(dir, 'seed', 'todos.json'), JSON.stringify([{ title: 'Changed seed' }]));
    mkdirSync(join(dir, 'handlers'));
    writeFileSync(join(dir, 'handlers', 'extra.js'), 'export default () => ({ status: 200 });\n');

    const response = await admin('POST', `/snapshots/${snapshot.id}/restore`);
    expect(response.status).toBe(200);
    const result = (await response.json()) as SnapshotRestore;
    expect(result.restored.id).toBe(snapshot.id);
    expect(result.before).toMatchObject({ name: 'Before restoring "Clean"', automatic: true });

    expect(titles(backend)).toEqual(['Buy milk', 'Walk the dog']);
    expect(backend.engine.store.insert('todos', { title: 'Next' }).id).toBe(3); // ids carry on from the snapshot
    expect(usernames(backend)).toEqual(['emilys']);
    expect(backend.engine.definition.collections.map((collection) => collection.name)).toEqual(['todos']);
    expect(JSON.parse(readFileSync(join(dir, 'backend.json'), 'utf8')).collections).toHaveLength(1);
    expect(readFileSync(join(dir, 'seed', 'todos.json'), 'utf8')).toBe(JSON.stringify(seed));
    expect(existsSync(join(dir, 'handlers'))).toBe(false);
    expect(existsSync(backend.engine.media.pathOf(media.id))).toBe(true);
    expect(existsSync(backend.engine.media.pathOf(later.id))).toBe(false);
    expect(backend.engine.media.get(later.id)).toBeUndefined();

    // The automatic snapshot undoes the restore.
    expect((await admin('POST', `/snapshots/${result.before.id}/restore`)).status).toBe(200);
    expect(titles(backend)).toEqual(['Walk the dog', 'Extra']);
    expect(usernames(backend).sort()).toEqual(['emilys', 'newbie']);
    expect(backend.engine.definition.collections.map((collection) => collection.name)).toEqual(['todos', 'notes']);
    expect(readFileSync(join(dir, 'handlers', 'extra.js'), 'utf8')).toContain('status: 200');
    expect(existsSync(backend.engine.media.pathOf(later.id))).toBe(true);
  });

  it('signs everyone out on a restore', async () => {
    const { backend, admin } = await setup();
    const snapshot = await save(admin, 'Signed out');
    const login = await fetch(`http://127.0.0.1:${String(backend.port)}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'emilys', password: 'emilyspass' }) });
    expect(login.status).toBe(200);
    expect(Number(backend.engine.store.db.prepare('SELECT COUNT(*) AS n FROM _refresh_tokens').get()?.n)).toBeGreaterThan(0);
    expect((await admin('POST', `/snapshots/${snapshot.id}/restore`)).status).toBe(200);
    expect(Number(backend.engine.store.db.prepare('SELECT COUNT(*) AS n FROM _refresh_tokens').get()?.n)).toBe(0);
  });

  it('answers 404 for an unknown or malformed id, and deletes a snapshot', async () => {
    const { admin } = await setup();
    for (const id of ['20260101T000000Z-abcdef', '..%2F..%2Fbackend', 'nope']) {
      expect((await admin('POST', `/snapshots/${id}/restore`)).status).toBe(404);
      expect((await admin('DELETE', `/snapshots/${id}`)).status).toBe(404);
    }
    const snapshot = await save(admin, 'Gone soon');
    expect((await admin('DELETE', `/snapshots/${snapshot.id}`)).status).toBe(200);
    expect((await admin('POST', `/snapshots/${snapshot.id}/restore`)).status).toBe(404);
  });

  it('keeps snapshots out of the backend archive', async () => {
    const { admin } = await setup();
    await save(admin, 'Inside');
    const zip = Buffer.from(await (await admin('GET', '/snapshot')).arrayBuffer());
    expect(zip.includes(Buffer.from('snapshots/'))).toBe(false);
  });

  it('puts the old handlers and seed files back when the definition of a snapshot cannot be applied', async () => {
    const { dir, backend, admin } = await setup();
    // A snapshot whose seed file is broken: saving does not read seed files, applying a new collection does.
    writeFileSync(join(dir, 'seed', 'todos.json'), 'not json');
    const broken = await save(admin, 'Broken seed');
    writeFileSync(join(dir, 'seed', 'todos.json'), JSON.stringify(seed));
    await backend.manager.commit({ ...definition(), collections: [], endpoints: [] }, { confirm: true });
    mkdirSync(join(dir, 'handlers'));
    writeFileSync(join(dir, 'handlers', 'keep.js'), 'export default () => ({});\n');
    const definitionText = readFileSync(join(dir, 'backend.json'), 'utf8');

    const response = await admin('POST', `/snapshots/${broken.id}/restore`);
    expect(response.status).toBe(400);
    expect(readFileSync(join(dir, 'seed', 'todos.json'), 'utf8')).toBe(JSON.stringify(seed));
    expect(readFileSync(join(dir, 'handlers', 'keep.js'), 'utf8')).toContain('export default');
    expect(readFileSync(join(dir, 'backend.json'), 'utf8')).toBe(definitionText);
    expect(backend.engine.definition.collections).toEqual([]);
  });
});

describe('reset to seed', () => {
  it('AC-1: keeps seed owners and refuses both old tokens when user ids are reused', async () => {
    const { backend, admin } = await setup(alerts([mine({ path: '/alerts', method: 'GET', action: 'list' })]));
    const auth = backend.engine.auth;
    const before = await auth.login('ocean', 'pass1234');
    if (!before.ok) throw new Error('Seed login failed');
    expect(before.user.id).toBe(2);
    expect((await admin('POST', '/users', { username: 'newbie', password: 'secret-pass' })).status).toBe(201);

    expect((await admin('POST', '/reset-to-seed')).status).toBe(200);
    const after = await auth.login('ocean', 'pass1234');
    if (!after.ok) throw new Error('Login after reset failed');
    const response = await fetch(`http://127.0.0.1:${String(backend.port)}/alerts`, {
      headers: { authorization: `Bearer ${after.accessToken}` },
    });
    expect(await response.json()).toMatchObject({ alerts: [{ title: 'Three', owner: 2 }] });
    expect(after.user.id).toBe(before.user.id);
    expect(auth.refresh(before.refreshToken).ok).toBe(false);
    expect(auth.userFromToken(before.accessToken)).toBeUndefined();
  });

  it('keeps a login from after a reset, also when the reset is undone and the backend starts again', async () => {
    const { dir, backend, admin } = await setup();
    const reset = (await (await admin('POST', '/reset-to-seed')).json()) as SeedReset;
    expect((await admin('POST', `/snapshots/${reset.before.id}/restore`)).status).toBe(200);
    const login = await backend.engine.auth.login('emilys', 'emilyspass');
    if (!login.ok) throw new Error('Login after the undo failed');
    await backend.stop();

    const again = await startBackend(dir, { port: 0, host: '127.0.0.1', https: false, adminListener: false });
    try {
      expect(again.engine.auth.userFromToken(login.accessToken)).toBeDefined();
    } finally {
      await again.stop();
    }
  });

  it('refuses a token and ends a connection of a user whose id belongs to somebody else after a restore', async () => {
    const { backend, admin } = await setup();
    const add = async (username: string): Promise<void> => {
      expect((await admin('POST', '/users', { username, password: 'secret-pass' })).status).toBe(201);
    };
    await add('anna');
    const reset = (await (await admin('POST', '/reset-to-seed')).json()) as SeedReset;
    await add('bert');
    const login = await backend.engine.auth.login('bert', 'secret-pass');
    if (!login.ok) throw new Error('Login failed');
    const close = vi.fn();
    backend.engine.realtime.hub('live', 'websocket').add({ id: 'a', ipHash: 'b', connectedAt: '', messagesIn: 0, messagesOut: 0, send: () => true, close });

    expect((await admin('POST', `/snapshots/${reset.before.id}/restore`)).status).toBe(200);

    expect(backend.engine.auth.accounts.byId(login.user.id)?.username).toBe('anna');
    expect(backend.engine.auth.userFromToken(login.accessToken)).toBeUndefined();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('refuses a login when the account is replaced while the password is checked', async () => {
    const { backend } = await setup();
    const { auth } = backend.engine;
    const pending = auth.login('emilys', 'emilyspass');
    auth.accounts.setPasswordHash(1, 'somebody else');
    expect((await pending).ok).toBe(false);
  });

  it('puts the seed rows and seed users back, after an automatic snapshot', async () => {
    const { backend, admin } = await setup();
    backend.engine.store.insert('todos', { title: 'Extra' });
    backend.engine.store.remove('todos', 1);
    expect((await admin('POST', '/users', { username: 'newbie', password: 'secret-pass' })).status).toBe(201);

    const response = await admin('POST', '/reset-to-seed');
    expect(response.status).toBe(200);
    const result = (await response.json()) as SeedReset;
    expect(result).toMatchObject({ rows: { todos: 2 }, users: 1, before: { name: 'Before reset to seed', automatic: true } });
    expect(backend.engine.store.list('todos').rows.map((row) => [row.id, row.title])).toEqual([
      [1, 'Buy milk'],
      [2, 'Walk the dog'],
    ]);
    expect(usernames(backend)).toEqual(['emilys']);

    // The automatic snapshot undoes it.
    expect((await admin('POST', `/snapshots/${result.before.id}/restore`)).status).toBe(200);
    expect(titles(backend)).toEqual(['Walk the dog', 'Extra']);
    expect(usernames(backend).sort()).toEqual(['emilys', 'newbie']);
  });

  it('changes nothing when a seed file is broken', async () => {
    const { dir, backend, admin } = await setup();
    backend.engine.store.insert('todos', { title: 'Extra' });
    writeFileSync(join(dir, 'seed', 'todos.json'), JSON.stringify([{ title: 'ok' }, { nope: true }]));
    const response = await admin('POST', '/reset-to-seed');
    expect(response.status).toBe(409);
    expect(titles(backend)).toEqual(['Buy milk', 'Walk the dog', 'Extra']);
    expect(usernames(backend)).toEqual(['emilys']);
  });

  it(`keeps the newest ${String(MAX_AUTOMATIC_SNAPSHOTS)} automatic snapshots and every named one`, async () => {
    const { admin } = await setup();
    const named = await save(admin, 'Mine');
    for (let i = 0; i < MAX_AUTOMATIC_SNAPSHOTS + 2; i += 1) expect((await admin('POST', '/reset-to-seed')).status).toBe(200);
    const listed = ((await (await admin('GET', '/snapshots')).json()) as { snapshots: SnapshotInfo[] }).snapshots;
    expect(listed.filter((info) => info.automatic)).toHaveLength(MAX_AUTOMATIC_SNAPSHOTS);
    expect(listed.filter((info) => !info.automatic).map((info) => info.id)).toEqual([named.id]);
  });
});
