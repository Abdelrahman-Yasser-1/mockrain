import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildOpenApi } from '../src/openapi.ts';
import { parseBackend } from '../src/schema.ts';
import { json, serve, stopAll } from './helpers.ts';
import { MOBILE_APP_BACKENDS } from './mobile-app-backends.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
type Client = { url: string; accessToken?: unknown };

// N7-AC-2: a new backend from the preset passes every case that the fixture passes.
describe.each(MOBILE_APP_BACKENDS)('$name', ({ definition: fixture }) => {
  let configured: Client;
  let defaults: Client;
  let refreshToken: unknown;
  const login = { username: 'river', password: 'pass1234' };
  const email = 'river@example.test';
  const tokens = { accessToken: expect.any(String), refreshToken: expect.any(String) };
  const user = { id: 1, username: 'river', email, firstName: '', lastName: '', gender: '', image: '' };
  const success = { success: true };
  const otp = { target: email, purpose: 'reset-password' };
  const product = { title: 'Pen', description: 'Blue', category: 'office', price: 3 };
  const item = { ...product, id: 1, stock: 0, thumbnail: '', rating: 0 };
  const page = { products: [item], total: 1, skip: 0, limit: 1 };
  const entry = { slug: 'start', fields: { title: 'Start' }, locale: 'en' };

  async function send(route: string, body?: unknown, signed = false, client = configured) {
    const [method, path] = route.split(' ');
    return fetch(client.url + path, {
      method: method!,
      headers: { 'content-type': 'application/json', ...(signed ? { authorization: 'Bearer ' + String(client.accessToken) } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
  beforeAll(async () => {
    const standard = { ...fixture };
    delete standard.invalidStatus;
    configured = await serve(fixture, { adminListener: false });
    defaults = await serve(standard, { adminListener: false });
    for (const client of [configured, defaults]) {
      const session = await json(await send('POST /auth/login', login, false, client));
      client.accessToken = session.accessToken;
      if (client === configured) refreshToken = session.refreshToken;
    }
  });
  afterAll(stopAll);

  it('N3: OpenAPI shows account inputs, optional logout credentials and status choices', () => {
    const spec = buildOpenApi(parseBackend(fixture));
    const body = (required: string[]) => ({ requestBody: { content: { 'application/json': { schema: { required } } } } });
    expect(spec.paths).toMatchObject({
      '/auth/login': { post: { responses: { 401: expect.anything(), 422: expect.anything() } } },
      '/auth/logout': { post: { requestBody: { required: false }, security: [{}, { bearerAuth: [] }] } },
      '/auth/reset-password': { post: body(['email', 'code', 'password']) },
      '/auth/delete-account': { post: body(['password']) },
      '/auth/me/photo': { put: { ...body(['data']), responses: { 413: expect.anything() } } },
    });
    expect(spec.paths).not.toHaveProperty(['/auth/logout', 'post', 'x-graphql']);
  });

  const cases: string[] = [];
  function route(name: string, signed = false) {
    return (outcome: string, body?: unknown, shape?: object, suffix = '', id = '1') => {
      const key = name + ' ' + outcome;
      cases.push(key);
      const code = outcome.replace(/^N[34]-/, '');
      it('N1: ' + key, async () => {
        const res = await send(name.split(':')[0] + (name.includes(':') ? id : '') + suffix, body === 'token' ? { refreshToken } : body, signed && code !== '401', code === '400' ? defaults : configured);
        const data = await json(res);
        const status = Number(code.slice(0, 3));
        expect(res.status).toBe(status);
        expect(data).toMatchObject(shape ?? { status });
      });
    };
  }
  it('N1: the list and HTTP cases agree in both directions', () => {
    const list = read('../../docs/specs/backend-app-v2/mobile-app-contract.md');
    const rows = list.split('\n').filter(line => /^\| (GET|POST|PUT|DELETE) /.test(line));
    expect(cases.slice().sort()).toEqual(rows.flatMap(line => {
      const [, name, , outcomes] = line.split('|').map(cell => cell.trim());
      return outcomes!.split(' ').map(code => name + ' ' + code);
    }).sort());
  });

  const issue = (path: string, status = 422) => ({ status, errors: expect.arrayContaining([expect.objectContaining({ path })]) });
  const signIn = route('POST /auth/login');
  signIn('200', login, { ...user, ...tokens });
  signIn('N3-401', { ...login, password: 'wrong' });
  signIn('400', {}, issue('body.username', 400));
  signIn('422', {}, issue('body.username'));
  const refresh = route('POST /auth/refresh');
  refresh('200', 'token', tokens);
  refresh('401', { refreshToken: 'expired' });
  refresh('400', {}, issue('body.refreshToken', 400));
  refresh('422', {}, issue('body.refreshToken'));
  const me = route('GET /auth/me', true);
  me('200', undefined, user);
  me('401');
  const forgot = route('POST /auth/forgot-password');
  forgot('200', { email }, success);
  forgot('200-unknown', { email: 'unknown@example.test' }, success);
  forgot('400', {}, issue('body.email', 400));
  forgot('422', {}, issue('body.email'));
  const verify = route('POST /auth/otp/verify');
  verify('200', { ...otp, code: '123456' }, success);
  verify('200-wrong', { ...otp, code: '111111' }, { success: false });
  verify('400', {}, issue('body.target', 400));
  verify('422', {}, issue('body.target'));
  const resend = route('POST /auth/otp/resend');
  resend('200', otp, { ...success, retryAfterSec: 60 });
  resend('400', {}, issue('body.target', 400));
  resend('422', {}, issue('body.target'));
  const add = route('POST /users/add');
  add('201', { ...login, username: 'lake', email: 'lake@example.test', firstName: 'Jo', lastName: 'Li' }, { username: 'lake', id: 3 });
  add('400', {}, issue('body.username', 400));
  add('422', {}, issue('body.username'));
  add('422-name', { username: 'river' }, issue('body.username'));
  add('422-email', { username: 'brook', email }, issue('body.email'));
  const edit = route('PUT /users/:id', true);
  edit('200', { firstName: 'Jo' }, { ...user, firstName: 'Jo' });
  edit('401', {});
  edit('403', {}, undefined, '', '2');
  edit('400', { email: 'broken' }, issue('body.email', 400));
  edit('422', { email: 'broken' }, issue('body.email'));
  edit('422-email', { email: 'ocean@example.test' }, issue('body.email'));
  route('GET /app-config')('200', undefined, { maintenance: { enabled: false }, flags: {}, storeUrls: {}, latestVersion: {}, minSupportedVersion: {} });
  const list = route('GET /products');
  list('200', undefined, page, '?skip=0&limit=1&sortBy=price&order=desc&category=office');
  list('400', undefined, issue('query.limit', 400), '?limit=-1');
  list('422', undefined, issue('query.limit'), '?limit=-1');
  const search = route('GET /products/search');
  search('200', undefined, page, '?q=Pen');
  search('400', undefined, issue('query.limit', 400), '?limit=-1');
  search('422', undefined, issue('query.limit'), '?limit=-1');
  const get = route('GET /products/:id');
  get('200', undefined, item);
  get('404', undefined, undefined, '', '99');
  get('N4-422', undefined, issue('params.id'), '', 'pen');
  cases.push('GET /products/:id N4-400');
  it('N1: GET /products/:id N4-400', async () => {
    const strict = await serve({ ...fixture, invalidStatus: 400 }, { adminListener: false });
    const res = await send('GET /products/pen', undefined, false, strict);
    expect(res.status).toBe(400);
    expect(await json(res)).toMatchObject(issue('params.id', 400));
    // Without the setting it stays 404, as before it existed.
    expect((await send('GET /products/pen', undefined, false, defaults)).status).toBe(404);
  });
  const create = route('POST /products/add', true);
  create('201', product, { ...item, id: 3 });
  create('401', product);
  create('400', {}, issue('body.title', 400));
  create('422', {}, issue('body.title'));
  const remove = route('DELETE /products/:id', true);
  remove('401');
  remove('404', undefined, undefined, '', '99');
  remove('200', undefined, item);
  const update = route('PUT /products/:id', true);
  update('N4-200', { price: 9 }, { title: 'Cup', description: 'Red', category: 'home', price: 9 }, '', '2');
  update('N4-401', { price: 9 }, undefined, '', '2');
  update('N4-404', { price: 9 }, undefined, '', '99');
  update('N4-400', { price: 'free' }, issue('body.price', 400), '', '2');
  update('N4-422', { price: 'free' }, issue('body.price'), '', '2');
  route('GET /products/category-list')('N4-200', undefined, ['home', 'office']);

  // River has the notifications 1 (read), 2 and 3. Number 4 is for another person.
  const news = (id: number, read: boolean) => ({ id, title: expect.any(String), body: expect.any(String), read });
  const notifications = route('GET /notifications', true);
  notifications('N4-200', undefined, { notifications: [news(3, false), news(2, false)], next: 2 }, '?limit=2');
  notifications('N4-200-last', undefined, { notifications: [news(1, true)], next: null }, '?limit=2&before=2');
  notifications('N4-401');
  notifications('N4-400', undefined, issue('query.before', 400), '?before=first');
  notifications('N4-422', undefined, issue('query.limit'), '?limit=0');
  const unread = route('GET /notifications/unread-count', true);
  unread('N4-200', undefined, { unread: 2 });
  unread('N4-401');
  const markRead = route('POST /notifications/:id/read', true);
  markRead('N4-200', undefined, success, '/read', '3');
  markRead('N4-401', undefined, undefined, '/read', '3');
  markRead('N4-404', undefined, undefined, '/read', '4');
  const readAll = route('POST /notifications/read-all', true);
  readAll('N4-200', undefined, success);
  readAll('N4-401');
  const dismiss = route('DELETE /notifications/:id', true);
  dismiss('N4-200', undefined, success, '', '3');
  dismiss('N4-401', undefined, undefined, '', '2');
  dismiss('N4-404', undefined, undefined, '', '4');
  it('N4: reading and deleting notifications changes the count and only the own ones', async () => {
    expect(await json(await send('GET /notifications/unread-count', undefined, true))).toEqual({ unread: 0 });
    const ocean = { ...configured, accessToken: (await json(await send('POST /auth/login', { ...login, username: 'ocean' }))).accessToken };
    expect(await json(await send('GET /notifications/unread-count', undefined, true, ocean))).toEqual({ unread: 1 });
    expect(await json(await send('GET /notifications', undefined, true))).toMatchObject({ notifications: [news(2, true), news(1, true)], next: null });
  });
  const settings = route('GET /notifications/settings', true);
  settings('N4-200', undefined, { news: true });
  settings('N4-401');
  const saveSettings = route('PUT /notifications/settings', true);
  saveSettings('N4-200', { news: false }, { news: false });
  saveSettings('N4-401', { news: false });
  saveSettings('N4-400', { news: 'no' }, issue('body.news', 400));
  saveSettings('N4-422', { news: 'no' }, issue('body.news'));
  it('N4: settings hold nothing but what the app knows, and stay saved', async () => {
    expect(await json(await send('GET /notifications/settings', undefined, true))).toEqual({ news: false });
  });
  const support = route('POST /support/messages', true);
  support('N4-201', { topic: 'order', message: 'Where is my pen?' }, success);
  support('N4-401', { topic: 'order', message: 'Hi' });
  support('N4-400', { topic: 'order' }, issue('body.message', 400));
  support('N4-422', { topic: 'order' }, issue('body.message'));
  it('N4-AC-3: no case of the list is skipped or still to do', () => {
    expect(read('./mobile-app-contract.test.ts')).not.toMatch(/\bit\.(todo|skip)\b/);
  });

  const content = route('GET /content/:type');
  content('200', undefined, { items: [entry], nextCursor: null }, '?locale=en', 'help');
  content('404');
  content('400', undefined, issue('locale', 400), '?locale=xx', 'help');
  content('422', undefined, issue('locale'), '?locale=xx', 'help');
  const detail = route('GET /content/:type/:idOrSlug');
  detail('200', undefined, entry, '', 'help/start');
  detail('404', undefined, undefined, '', 'help/missing');
  detail('400', undefined, issue('locale', 400), '?locale=xx', 'help/start');
  detail('422', undefined, issue('locale'), '?locale=xx', 'help/start');
  const logout = route('POST /auth/logout');
  logout('N3-200-unknown', { refreshToken: 'unknown' }, success);
  logout('N3-400', {}, issue('body.refreshToken', 400));
  cases.push('POST /auth/logout N3-200');
  it('N3: logout ends only the given session and is safe to repeat', async () => {
    const other = { ...configured, accessToken: (await json(await send('POST /auth/login', login))).accessToken };
    for (const mode of ['refresh', 'access', 'both']) {
      const session = await json(await send('POST /auth/login', login));
      const client = { ...configured, accessToken: session.accessToken };
      const body = { refreshToken: session.refreshToken };
      for (let i = 0; i < 2; i++) {
        expect(await json(await send('POST /auth/logout', mode === 'access' ? {} : body, mode !== 'refresh', client))).toEqual(success);
      }
      expect((await send('GET /auth/me', undefined, true, client)).status).toBe(401);
      expect((await send('POST /auth/refresh', body)).status).toBe(401);
      expect((await send('GET /auth/me', undefined, true, other)).status).toBe(200);
    }
  });
  const photoPath = 'PUT /auth/me/photo';
  const photo = route(photoPath, true);
  photo('N3-401', { data: null });
  photo('N3-400', { data: 'data:image/png;base64,R0lGODlh' }, issue('body.data', 400));
  photo('N3-413', { data: Buffer.alloc(129).toString('base64') });
  const png = 'data:image/jpeg;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  cases.push(photoPath + ' N3-200', photoPath + ' N3-200-remove');
  it('N3-AC-3: a phone can download each photo until replacement or removal', async () => {
    const { backend, url } = await serve(fixture, { adminListener: false });
    const client = { url, accessToken: (await json(await send('POST /auth/login', login, false, { url }))).accessToken };
    const put = async (data: string | null) => json(await send(photoPath, { data }, true, client));
    let old = '';
    let file = '';
    for (const [data, mime] of [[png, 'image/png'], ['/9j/', 'image/jpeg'], ['UklGRgAAAABXRUJQ', 'image/webp']] as const) {
      const profile = await put(data);
      expect(profile).toMatchObject({ ...user, image: expect.stringContaining(url) });
      if (old) {
        expect((await fetch(old)).status).toBe(404);
        expect(existsSync(file)).toBe(false);
      }
      old = String(profile.image);
      file = backend.engine.media.pathOf(old.split('/').at(-1)!);
      const res = await fetch(old);
      expect(res.headers.get('content-type')).toBe(mime);
      expect(Buffer.from(await res.arrayBuffer())).toEqual(Buffer.from(data.split(',').at(-1)!, 'base64'));
    }
    expect(await put(null)).toMatchObject(user);
    expect(existsSync(file)).toBe(false);
    expect((await fetch(old)).status).toBe(404);
  });

  const deletePath = 'POST /auth/delete-account';
  const close = route(deletePath, true);
  close('N3-401', {});
  close('N3-400', { password: 'wrong' }, issue('body.password', 400));
  close('N3-422', { password: 'wrong' }, issue('body.password'));
  cases.push(deletePath + ' N3-200');
  it('N3-AC-2: delete only this account, its sessions, codes, rows and photo', async () => {
    const { backend, url } = await serve({
      ...fixture,
      collections: [{ name: 'notes', fields: [{ name: 'owner', type: 'number' }], seed: [{ owner: 1 }, { owner: 2 }] }],
      endpoints: [...fixture.endpoints!.filter(e => e.type !== 'crud'), { id: 'notes', type: 'crud', collection: 'notes', action: 'list', method: 'GET', path: '/notes', auth: 'bearer', ownerField: 'owner' }],
    }, { adminListener: false });
    const client = { url, accessToken: (await json(await send('POST /auth/login', login, false, { url }))).accessToken };
    await send('POST /auth/forgot-password', { email }, false, client);
    const profile = await json(await send(photoPath, { data: png }, true, client));
    const file = backend.engine.media.pathOf(String(profile.image).split('/').at(-1)!);
    expect(existsSync(file)).toBe(true);
    const db = backend.engine.store.db;
    expect(db.prepare('SELECT * FROM _password_resets').all()).toHaveLength(1);
    expect(await json(await send(deletePath, { password: login.password }, true, client))).toEqual(success);
    expect(existsSync(file)).toBe(false);
    expect(backend.engine.auth.accounts.byId(1)).toBeUndefined();
    expect(backend.engine.auth.accounts.byId(2)).toBeDefined();
    expect(db.prepare('SELECT owner FROM notes').all()).toEqual([{ owner: 2 }]);
    for (const table of ['_refresh_tokens', '_password_resets', '_photos', '_media']) {
      expect(db.prepare('SELECT * FROM ' + table).all()).toHaveLength(0);
    }
  });

  const change = route('POST /auth/change-password', true);
  change('401', {});
  change('400', { currentPassword: login.password, password: 'x' }, issue('body.password', 400));
  change('422', { currentPassword: 'wrong', password: 'newpass1' }, issue('body.currentPassword'));
  change('200', { currentPassword: login.password, password: 'newpass1' }, tokens);

  it('N3-AC-1: the fixed test code needs a request and works once', async () => {
    const client = await serve(fixture, { testMode: true, adminListener: false });
    const reset = async () => json(await send(resetPath, resetBody, false, client));
    expect(await reset()).toEqual({ success: false });
    await send('POST /auth/forgot-password', { email }, false, client);
    expect(await reset()).toEqual(success);
    expect(await reset()).toEqual({ success: false });
  });

  const resetPath = 'POST /auth/reset-password';
  route(resetPath)('N3-400', {}, issue('body.email', 400));
  const resetBody = { email, password: 'Pass1234!', code: '123456' };
  for (const outcome of ['200', '200-wrong', '200-used', '200-expired']) {
    cases.push(resetPath + ' N3-' + outcome);
    it('N3-AC-1: reset password ' + outcome, async () => {
      let now = Date.now();
      const client = await serve(fixture, { adminListener: false, now: () => new Date(now) });
      try {
        const post = async (path: string, body: unknown) => json(await send('POST /auth/' + path, body, false, client));
        const reset = (code = resetBody.code) => post('reset-password', { ...resetBody, code });
        const check = (code: string) => post('otp/verify', { ...otp, code });
        const sessions = [await post('login', login), await post('login', login)];
        await post('forgot-password', { email });
        if (outcome === '200-expired') {
          now += 600_000;
          expect(await reset()).toEqual({ success: false });
          return;
        }
        if (outcome === '200-wrong') {
          for (let i = 0; i < 4; i++) expect(await check('999999')).toEqual({ success: false });
          expect(await reset('999999')).toEqual({ success: false });
          expect(await check(resetBody.code)).toEqual({ success: false });
          expect(await reset()).toEqual({ success: false });
          await post('otp/resend', otp);
        }
        expect(await check(resetBody.code)).toEqual(success);
        if (outcome === '200-used') {
          const results = await Promise.all([reset(), reset()]);
          expect(results).toEqual(expect.arrayContaining([success, { success: false }]));
        } else {
          expect(await reset()).toEqual(success);
        }
        expect(await reset()).toEqual({ success: false });
        expect(await post('login', login)).toMatchObject({ status: 401 });
        expect(await post('login', { ...login, password: resetBody.password })).toMatchObject(tokens);
        for (const session of sessions) {
          expect(await post('refresh', { refreshToken: session.refreshToken })).toMatchObject({ status: 401 });
          expect((await send('GET /auth/me', undefined, true, { ...client, accessToken: session.accessToken })).status).toBe(401);
        }
      } finally {
        await client.backend.stop();
      }
    });
  }

  for (const [index, path] of ['/auth/login', '/auth/forgot-password', '/auth/otp/verify', '/auth/otp/resend', '/users/add', '/auth/change-password', '/auth/reset-password', '/auth/delete-account'].entries()) {
    const key = 'POST ' + path + (index >= 6 ? ' N3-429' : ' 429');
    cases.push(key);
    it('N1: ' + key, async () => {
      const limited = await serve({ ...fixture, faults: { rateLimit: { requests: 1, perSeconds: 60 } } }, { adminListener: false });
      try {
        const hit = () => fetch(limited.url + path, { method: 'POST' });
        await hit();
        expect((await hit()).status).toBe(429);
      } finally {
        await limited.backend.stop();
      }
    });
  }
});
