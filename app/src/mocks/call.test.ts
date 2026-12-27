import { describe, expect, it } from 'vitest';

import type { EndpointDef } from '../api/types';
import { addressOf, buildCall, callOf, defaultCall, editCall, noticeOf, runnerCall, paramNames, type CallKept } from './call';

const checkout = {
  id: 'post.checkout',
  type: 'static',
  method: 'POST',
  path: '/carts/:cartId/checkout',
  status: 201,
  auth: 'bearer',
  request: {
    params: { type: 'object', properties: { cartId: { type: 'string', example: 'crt 77' } } },
    query: { type: 'object', properties: { currency: { type: 'string', example: 'EGP' }, coupon: { type: 'string' } }, required: ['currency'] },
    headers: [{ name: 'Idempotency-Key', required: true, example: 'c0ffee-02' }, { name: 'X-Debug' }],
    example: { cardNumber: '4000' },
  },
} as EndpointDef;
const item = { id: 'get.item', type: 'crud', method: 'GET', path: '/items/:id', collection: 'items', action: 'get' } as EndpointDef;
const issued = { userId: '1', username: 'emilys', token: 'secret-token', at: 0 };

describe('T17.W3b: the call of one route', () => {
  it('starts from the description of the route', () => {
    const call = defaultCall(checkout, '/api', null);
    expect(call).toMatchObject({ method: 'POST', path: '/api/carts/:cartId/checkout', params: { cartId: 'crt 77' }, actAs: null });
    expect(call.query.map((row) => [row.key, row.value, row.enabled, row.description])).toEqual([
      ['currency', 'EGP', true, 'string, required'],
      ['coupon', '', false, 'string'],
    ]);
    expect(call.headers.map((row) => [row.key, row.value, row.enabled])).toEqual([
      ['Idempotency-Key', 'c0ffee-02', true],
      ['X-Debug', '', false],
      ['Content-Type', 'application/json', true],
    ]);
    expect(JSON.parse(call.body)).toEqual({ cardNumber: '4000' });
  });

  it('is the same call each time it is made, so that edits can be told apart', () => {
    expect(defaultCall(checkout, '/api', null)).toEqual(defaultCall(checkout, '/api', null));
  });

  it('takes the example of a built-in route', () => {
    const login = { id: 'post.login', type: 'auth', method: 'POST', path: '/login', action: 'login' } as EndpointDef;
    expect(JSON.parse(defaultCall(login, undefined, { username: 'emilys' }).body)).toEqual({ username: 'emilys' });
    expect(defaultCall(login, undefined, null).body).toBe('');
  });

  it('W3c-AC-3: starts an upload with a small file, so that Send works at once', () => {
    const upload = { id: 'post.files', type: 'upload', method: 'POST', path: '/files' } as EndpointDef;
    const call = defaultCall(upload, undefined, undefined);
    expect(noticeOf(call)).toBeNull();
    expect(buildCall(call).request).toEqual({ method: 'POST', path: '/files?name=example.txt', headers: [['Content-Type', 'text/plain']], body: 'This is a sample file.' });
  });

  it('fills the address at once, and shows a name that has no value yet', () => {
    const call = defaultCall(item, '/api', null);
    expect(addressOf(call, 'https://localhost:8443/')).toBe('https://localhost:8443/api/items/:id');
    const filled = { ...call, params: { id: 'a/b 7' }, query: [{ id: 'q', enabled: true, key: 'lang', value: 'ar', description: '' }] };
    expect(addressOf(filled, 'https://localhost:8443')).toBe('https://localhost:8443/api/items/a%2Fb%207?lang=ar');
    expect(paramNames({ ...call, path: '/shops/:shop/items/:id' })).toEqual(['shop', 'id']);
  });

  it('keeps the edits of a person over a route that was saved again', () => {
    let kept: CallKept | null = editCall(null, defaultCall(item, undefined, null), { params: { id: '7' } });
    const moved = defaultCall({ ...item, path: '/v2/items/:id' }, '/api', null);
    expect(callOf(kept, moved)).toMatchObject({ path: '/api/v2/items/:id', params: { id: '7' } });
    kept = editCall(kept, moved, { method: 'DELETE' });
    expect(callOf(kept, moved)).toMatchObject({ method: 'DELETE', path: '/api/v2/items/:id', params: { id: '7' } });
    expect(callOf(null, moved)).toEqual(moved);
  });

  it('builds what is sent, with the token of Act as, and names the headers that stay behind', () => {
    const call = { ...defaultCall(checkout, '/api', null), actAs: issued };
    call.headers = [...call.headers, { id: 'typed', enabled: true, key: 'Authorization', value: 'Bearer typed', description: '' }];
    const built = buildCall(call);
    expect(built.request).toEqual({
      method: 'POST',
      path: '/api/carts/crt%2077/checkout?currency=EGP',
      headers: [['Content-Type', 'application/json'], ['Authorization', 'Bearer secret-token']],
      body: call.body,
    });
    expect(built.path).toBe('/api/carts/crt%2077/checkout');
    expect(built.leftOut).toEqual(['Idempotency-Key']);
    expect(built.allHeaders.map(([name]) => name)).toEqual(['Idempotency-Key', 'Content-Type', 'Authorization']);
    expect(buildCall({ ...call, actAs: null }).request.headers).toContainEqual(['Authorization', 'Bearer typed']);
    expect(buildCall({ ...call, method: 'GET' }).request.body).toBeNull();
  });

  it('says before the call what is wrong with it, and sends it all the same', () => {
    const call = defaultCall(checkout, undefined, null);
    expect(noticeOf(call)).toBeNull();
    const broken = { ...call, body: '{ "a": ' };
    expect(noticeOf(broken)).toBe('The body is not valid JSON. Send still sends it as it is.');
    expect(buildCall(broken).request.body).toBe('{ "a": ');
    expect(noticeOf({ ...broken, method: 'GET' })).toBeNull();
    const text = { ...broken, headers: [{ id: 'h', enabled: true, key: 'content-type', value: 'text/plain', description: '' }] };
    expect(noticeOf(text)).toBeNull();
    expect(noticeOf({ ...call, params: { cartId: ' ' } })).toBe('cartId has no value, so the address holds :cartId. Fill it in under Params.');
    expect(noticeOf({ ...call, path: '/:a/:b', params: {} })).toBe('a and b have no value, so the address holds :a and :b. Fill them in under Params.');
  });

  it('W9: becomes a request of Requests, with the address, the headers and the body as they are here', () => {
    const call = defaultCall(checkout, '/api', null);
    const { request, left } = runnerCall(call);
    expect(request).toMatchObject({ method: 'POST', url: '{{baseUrl}}/api/carts/crt%2077/checkout?currency=EGP', body: { kind: 'json', text: call.body } });
    // Requests can send every header, also the ones that a Send in Routes leaves out.
    expect(request.headers.map(({ name }) => name)).toEqual(['Idempotency-Key', 'Content-Type']);
    expect(left).toEqual([]);
    const text = [{ id: 'h', enabled: true, key: 'content-type', value: 'text/plain', description: '' }];
    expect(runnerCall({ ...call, headers: text }).request.body).toMatchObject({ kind: 'text' });
    expect(runnerCall({ ...call, method: 'GET' }).request).not.toHaveProperty('body');
  });

  it('W9: takes no secret to Requests, because its open tabs are kept on this computer', () => {
    const call = { ...defaultCall(checkout, '/api', null), actAs: issued };
    const actAs = runnerCall(call);
    expect(actAs.request.headers).toContainEqual({ name: 'Authorization', value: `Bearer {{$appUser:${issued.username}}}` });
    expect(JSON.stringify(actAs)).not.toContain(issued.token);
    const names = ['Authorization', 'Cookie', 'X-Api-Key', 'X-Session-Token', 'X-CSRF-Token', 'Client-Secret', 'X-Password'];
    const typed = names.map((key) => ({ id: key, enabled: true, key, value: 'do-not-keep', description: '' }));
    const own = runnerCall({ ...call, actAs: null, headers: typed });
    expect(own.left).toEqual(names);
    expect(JSON.stringify(own)).not.toContain('do-not-keep');
  });
});
