import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { BackendInput } from '../src/schema.ts';

import { json, serve, stopAll } from './helpers.ts';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/mobile-app/backend.json', import.meta.url), 'utf8')) as BackendInput;
let url = '';
let token = '';

async function send(route: string, body: unknown): Promise<{ status: number; errors: Record<string, string>; detail: unknown }> {
  const [method = '', path = ''] = route.split(' ');
  const response = await fetch(url + path, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const reply = await json(response);
  const errors = (reply.errors ?? []) as { path: string; message: string }[];
  return { status: response.status, errors: Object.fromEntries(errors.map((issue) => [issue.path, issue.message])), detail: reply.detail };
}

beforeAll(async () => {
  ({ url } = await serve(fixture, { adminListener: false }));
  token = String((await json(await fetch(`${url}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'river', password: 'pass1234' }) }))).accessToken);
});
afterAll(stopAll);

/** Each route that takes a body, a body with wrong values, and what each field has to say. */
const WRONG: [route: string, body: unknown, errors: Record<string, string>][] = [
  ['POST /auth/login', {}, { 'body.username': 'Required.', 'body.password': 'Required.' }],
  ['POST /auth/login', { username: 5, password: ['x'], expiresInMins: 'ten' }, { 'body.username': 'Must be a string.', 'body.password': 'Must be a string.', 'body.expiresInMins': 'Must be a number.' }],
  ['POST /auth/login', { username: 'river', password: 'x', expiresInMins: 0 }, { 'body.expiresInMins': 'Must be more than 0.' }],
  ['POST /auth/refresh', { refreshToken: null }, { 'body.refreshToken': 'Must be a string.' }],
  ['POST /auth/forgot-password', { email: '' }, { 'body.email': 'Required.' }],
  ['POST /auth/otp/verify', { target: 1 }, { 'body.target': 'Must be a string.', 'body.code': 'Required.' }],
  ['POST /auth/otp/resend', {}, { 'body.target': 'Required.' }],
  ['POST /auth/reset-password', { email: 'river', code: '', password: 'x' }, { 'body.email': 'Must be an email address.', 'body.code': 'Required.', 'body.password': 'Use at least 6 characters.' }],
  ['POST /auth/change-password', { password: 'newpass1' }, { 'body.currentPassword': 'The current password is wrong.' }],
  ['POST /auth/delete-account', {}, { 'body.password': 'Required.' }],
  ['PUT /auth/me/photo', {}, { 'body.data': 'Send a picture as base64, or null to remove the photo.' }],
  ['PUT /auth/me/photo', { data: 7 }, { 'body.data': 'Send a picture as base64, or null to remove the photo.' }],
  ['POST /users/add', { username: 'a'.repeat(65), email: 'x' }, { 'body.username': 'Use at most 64 characters.', 'body.email': 'Must be an email address.' }],
  ['PUT /users/1', { firstName: false }, { 'body.firstName': 'Must be a string.' }],
  ['POST /products', { title: 1, extra: true }, { 'body.title': 'Must be a string.' }],
  ['PUT /products/1', { price: 'free' }, { 'body.price': 'Must be a number.' }],
  ['POST /notifications/3/read', { read: 'yes', titel: 'x' }, { 'body.titel': 'Unknown field "titel".' }],
  ['POST /notifications/read-all', { title: 5 }, { 'body.title': 'Must be a string.' }],
  ['PUT /notifications/settings', { news: 'no' }, { 'body.news': 'Must be true or false.' }],
  ['POST /support/messages', {}, { 'body.topic': 'Required.', 'body.message': 'Required.' }],
];

describe('N7: a wrong body gets a reply that says what to change', () => {
  it.each(WRONG)('%s with %j', async (route, body, errors) => {
    const reply = await send(route, body);
    expect(reply).toMatchObject({ status: 422, errors });
    expect(Object.keys(reply.errors)).toHaveLength(Object.keys(errors).length);
    // The first problem also stands in `detail`, which many apps show.
    expect(reply.detail).toBe(`${Object.keys(reply.errors)[0] ?? ''}: ${Object.values(reply.errors)[0] ?? ''}`);
  });

  it('says it the same way for the request rules of a static route', async () => {
    const rules = { type: 'object', required: ['name'], properties: { name: { type: 'string' }, size: { enum: ['s', 'm'] }, count: { type: 'integer', minimum: 1 } } };
    const { url: own } = await serve({
      name: 'rules',
      invalidRequests: 'reject',
      endpoints: [{ id: 'orders', type: 'static', method: 'POST', path: '/orders', body: {}, request: { body: rules, query: { type: 'object', properties: { page: { type: 'integer' } } } } }],
    });
    const reply = await json(await fetch(`${own}/orders?page=two`, { method: 'POST', body: JSON.stringify({ size: 'xl', count: 0 }) }));
    expect(reply.errors).toEqual([
      { path: 'query.page', message: 'Must be a number.' },
      { path: 'body.name', message: 'Required.' },
      { path: 'body.size', message: 'Must be one of: s, m.' },
      { path: 'body.count', message: 'Must be at least 1.' },
    ]);
  });

  it.each([...new Set(WRONG.map(([route]) => route))])('%s with a list, or with text that is not JSON', async (route) => {
    expect(await send(route, [])).toMatchObject({ status: 422, errors: { body: 'Send a JSON object.' } });
    expect(await send(route, '{"a":')).toMatchObject({ status: 400, detail: 'The request body is not valid JSON.' });
  });
});
