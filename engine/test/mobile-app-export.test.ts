import { afterEach, expect, it } from 'vitest';

import { parseBackend, type BackendInput } from '../src/schema.ts';

import { ExportCheck } from './export-check.ts';
import { serve, stopAll } from './helpers.ts';
import { MOBILE_APP_BACKENDS } from './mobile-app-backends.ts';

afterEach(stopAll);

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const LOGIN = { username: 'river', password: 'pass1234' };
const EMAIL = 'river@example.test';

/** Sends every request of a mobile app backend, good and wrong, and returns the check with what differs. */
async function callEverything(definition: BackendInput): Promise<ExportCheck> {
  const { url } = await serve(definition, { adminListener: false });
  const check = new ExportCheck(parseBackend(definition), url);
  const wrong = definition.invalidStatus ?? 400;
  const taken = definition.invalidStatus ?? 409;
  let token = '';
  const guest = (request: string, status: number, body?: unknown): Promise<Record<string, unknown>> => check.call({ request, status, body });
  const user = (request: string, status: number, body?: unknown): Promise<Record<string, unknown>> => check.call({ request, status, body, token });

  const session = await guest('POST /auth/login', 200, { ...LOGIN, expiresInMins: 30 });
  await guest('POST /auth/login', wrong, {});
  await guest('POST /auth/login', 400, '{"username":');
  await guest('POST /auth/login', 401, { ...LOGIN, password: 'wrong' });
  const renewed = await guest('POST /auth/refresh', 200, { refreshToken: session.refreshToken });
  await guest('POST /auth/refresh', 401, { refreshToken: 'unknown' });
  await guest('POST /auth/refresh', wrong, {});
  token = String(renewed.accessToken);
  await user('GET /auth/me', 200);
  await guest('GET /auth/me', 401);

  await guest('POST /users/add', 201, { username: 'lake', password: 'pass1234', email: 'lake@example.test', firstName: 'Jo', lastName: 'Li' });
  await guest('POST /users/add', taken, { username: 'river' });
  await guest('POST /users/add', wrong, {});
  await user('PUT /users/1', 200, { firstName: 'Jo', lastName: 'Li', gender: 'other', image: '' });
  await user('PUT /users/1', taken, { email: 'ocean@example.test' });
  await user('PUT /users/2', 403, {});
  await guest('PUT /users/1', 401, {});
  await user('PUT /auth/me/photo', 200, { data: PNG });
  await user('PUT /auth/me/photo', 200, { data: null });
  await user('PUT /auth/me/photo', wrong, { data: 'text' });
  await user('PUT /auth/me/photo', 413, { data: Buffer.alloc(129).toString('base64') });
  await guest('PUT /auth/me/photo', 401, { data: null });

  await guest('GET /app-config', 200);
  // Only the preset has announcements.
  if (definition.contentTypes?.some((type) => type.name === 'announcement')) {
    await guest('GET /content/announcement?locale=ar', 200);
    await guest('GET /content/announcement/welcome', 200);
  }
  await guest('GET /products?skip=0&limit=1&sortBy=price&order=desc&category=office', 200);
  await guest('GET /products?sort=-price&page=1&pageSize=1', 200);
  await guest('GET /products?limit=-1', wrong);
  await guest('GET /products/search?q=Pen', 200);
  await guest('GET /products/category-list', 200);
  await guest('GET /products/1', 200);
  await guest('GET /products/99', 404);
  await guest('GET /products/pen', definition.invalidStatus ?? 404);
  const pen = { title: 'Pen', description: 'Blue', category: 'office', price: 3 };
  await user('POST /products', 201, pen);
  await user('POST /products/add', 201, pen);
  await user('POST /products', wrong, {});
  await guest('POST /products', 401, pen);
  await user('PUT /products/1', 200, { price: 9 });
  await user('PUT /products/1', wrong, { price: 'free' });
  await user('PUT /products/99', 404, { price: 9 });
  await user('DELETE /products/2', 200);
  await user('DELETE /products/99', 404);

  await user('GET /notifications?limit=2', 200);
  await user('GET /notifications?limit=2&before=2&read=true', 200);
  await user('GET /notifications?limit=0', wrong);
  await guest('GET /notifications', 401);
  await user('GET /notifications/unread-count', 200);
  await user('POST /notifications/3/read', 200);
  await user('POST /notifications/4/read', 404);
  await user('POST /notifications/read-all', 200);
  await user('DELETE /notifications/3', 200);
  await user('DELETE /notifications/4', 404);
  await user('GET /notifications/settings', 200);
  await user('PUT /notifications/settings', 200, { news: false });
  await user('PUT /notifications/settings', wrong, { news: 'no' });
  await user('POST /support/messages', 201, { topic: 'order', message: 'Where is my pen?' });
  await user('POST /support/messages', wrong, { topic: 'order' });
  await guest('POST /support/messages', 401, { topic: 'order', message: 'Hi' });

  await guest('GET /content', 200);
  await guest('GET /content/help?locale=en&limit=1&skip=0', 200);
  await guest('GET /content/help?locale=xx', wrong);
  await guest('GET /content/help/start', 200);
  await guest('GET /content/help/missing', 404);
  await guest('GET /content/help/start?locale=xx', wrong);

  const form = new FormData();
  form.append('file', new Blob(['hello'], { type: 'text/plain' }), 'a.txt');
  const file = await guest('POST /media/upload', 201, form);
  await guest('POST /media/upload', 400, new FormData());
  const large = new FormData();
  large.append('file', new Blob(['x'.repeat(200)]), 'b.txt');
  await guest('POST /media/upload', 413, large);
  await guest(`GET /media/${String(file.id)}`, 200);
  await guest('GET /media/missing', 404);

  const code = { target: EMAIL, purpose: 'reset-password' };
  await guest('POST /auth/forgot-password', 200, { email: EMAIL });
  await guest('POST /auth/forgot-password', wrong, {});
  await guest('POST /auth/otp/resend', 200, code);
  await guest('POST /auth/otp/resend', wrong, {});
  await guest('POST /auth/otp/verify', 200, { ...code, code: '123456' });
  await guest('POST /auth/otp/verify', wrong, {});
  const changed = await user('POST /auth/change-password', 200, { currentPassword: LOGIN.password, password: 'newpass1' });
  token = String(changed.accessToken);
  await user('POST /auth/change-password', 200, { firstName: 'Jo' });
  await user('POST /auth/change-password', wrong, { currentPassword: 'wrong', password: 'newpass2' });
  await guest('POST /auth/reset-password', 200, { email: EMAIL, code: '123456', password: 'newpass3' });
  await guest('POST /auth/reset-password', wrong, {});
  const again = await guest('POST /auth/login', 200, { ...LOGIN, password: 'newpass3' });
  await guest('POST /auth/logout', 200, { refreshToken: again.refreshToken });
  await guest('POST /auth/logout', wrong, {});
  token = String((await guest('POST /auth/login', 200, { ...LOGIN, password: 'newpass3' })).accessToken);
  await user('POST /auth/delete-account', wrong, { password: 'wrong' });
  await user('POST /auth/delete-account', 200, { password: 'newpass3' });
  await user('POST /auth/delete-account', 401, { password: 'newpass3' });
  return check;
}

for (const { name: backend, definition: all } of MOBILE_APP_BACKENDS) {
  // A handler is code, so the export cannot know its reply.
  const own = { ...all, endpoints: all.endpoints?.filter((endpoint) => endpoint.type !== 'handler') };
  const { invalidStatus: _invalidStatus, ...standard } = own;
  for (const [name, definition] of [['422 for a wrong field', own], ['the usual statuses', standard]] as const) {
    it(`N7: every reply of ${backend} fits its OpenAPI export and its types, with ${name}`, async () => {
      const check = await callEverything(definition);
      expect(check.problems).toEqual([]);
      expect(check.missed()).toEqual([]);
      expect(check.typeErrors()).toBe('');
    });
  }
}
