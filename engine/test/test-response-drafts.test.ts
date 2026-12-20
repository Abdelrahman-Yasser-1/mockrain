import { afterEach, describe, expect, it } from 'vitest';

import type { BackendInput } from '../src/schema.ts';

import { json, serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const definition: BackendInput = {
  name: 'drafts',
  endpoints: [
    { id: 'get.job', type: 'static', method: 'GET', path: '/job', body: { state: 'normal' }, scenarios: { done: { body: { state: 'done' } } } },
    { id: 'get.other', type: 'static', method: 'GET', path: '/other', body: { other: true } },
  ],
};

type Served = Awaited<ReturnType<typeof serve>>;

const admin = (backend: Served['backend'], path: string, method = 'GET', body?: unknown): Promise<Response> =>
  fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin${path}`, {
    method,
    headers: { authorization: `Bearer ${backend.admin.token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

async function draft(backend: Served['backend'], endpointId: string, scenario: unknown): Promise<Response> {
  return admin(backend, '/drafts', 'POST', { endpointId, scenario });
}

describe('T17.S3b: Test response drafts', () => {
  it('answers one request with the draft, by its token, and changes nothing else', async () => {
    const { url, backend } = await serve(definition);
    const made = await draft(backend, 'get.job', { status: 409, body: { state: 'conflict' }, headers: { 'x-why': 'draft' } });
    expect(made.status).toBe(201);
    const { token, header } = (await json(made)) as { token: string; header: string };
    expect(header).toBe('x-mockrain-draft');
    const tested = await fetch(`${url}/job`, { headers: { [header]: token } });
    expect(tested.status).toBe(409);
    expect(tested.headers.get('x-why')).toBe('draft');
    expect(await json(tested)).toEqual({ state: 'conflict' });
    // The draft is not saved and picks nothing: the next plain request gets the normal response.
    expect(await json(await fetch(`${url}/job`))).toEqual({ state: 'normal' });
    expect(((await json(await admin(backend, '/scenarios'))) as { active: Record<string, string> }).active).toEqual({});
  });

  it('ignores an unknown token and a token sent to another route', async () => {
    const { url, backend } = await serve(definition);
    const { token } = (await json(await draft(backend, 'get.job', { body: { state: 'draft' } }))) as { token: string };
    expect(await json(await fetch(`${url}/job`, { headers: { 'x-mockrain-draft': 'nope' } }))).toEqual({ state: 'normal' });
    expect(await json(await fetch(`${url}/other`, { headers: { 'x-mockrain-draft': token } }))).toEqual({ other: true });
  });

  it('refuses a scenario that backend.json would not take, and an unknown route', async () => {
    const { backend } = await serve(definition);
    expect((await draft(backend, 'get.job', { status: 'teapot' })).status).toBe(400);
    expect((await draft(backend, 'get.nothing', { status: 200 })).status).toBe(404);
  });
});
