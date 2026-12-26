import { describe, expect, it } from 'vitest';

import type { EndpointDef } from '../api/types';
import { formFrom } from '../lib/endpointForm';
import { applyDrafts, draftKeys, isBehind, type RouteDrafts } from './drafts';
import { requestFields } from './request';
import { draftOf } from './responses';

const route = {
  id: 'post.orders',
  type: 'static',
  method: 'POST',
  path: '/orders',
  status: 201,
  body: { ok: true },
  tags: ['Orders'],
  request: { example: { qty: 1 } },
} as EndpointDef;
const none: RouteDrafts = { form: null, request: null, responses: null };
const form = (part: Partial<ReturnType<typeof formFrom>>) => ({ base: formFrom(route, []), edited: { ...formFrom(route, []), ...part } });
const request = (edits: { signIn?: boolean; example?: string }) => ({ base: requestFields(route), edits });
const responses = (status: string) => {
  const base = draftOf(route);
  return { base, edited: { ...base, fixed: base.fixed === null ? null : { ...base.fixed, status } } };
};

describe('W3a-AC-1: the drafts of one route saved together', () => {
  it('keeps the parts of a backend apart, also when its folder has a colon', () => {
    expect(draftKeys('C:\\work\\shop', 'get.a')).toEqual({ form: 'form:C:\\work\\shop:get.a', request: 'request:C:\\work\\shop:get.a', responses: 'responses:C:\\work\\shop:get.a' });
  });

  it('puts the form, the request and the responses into one route', () => {
    expect(applyDrafts(route, { form: form({ path: '/orders/new' }), request: request({ signIn: true, example: '{"qty":2}' }), responses: responses('202') }, [])).toEqual({
      endpoint: expect.objectContaining({ id: 'post.orders', path: '/orders/new', auth: 'bearer', status: 202, body: { ok: true }, tags: ['Orders'], request: { example: { qty: 2 } } }) as EndpointDef,
    });
  });

  it('keeps what was saved again since the edits began', () => {
    const now = { ...route, summary: 'New words', status: 200 } as EndpointDef;
    expect(applyDrafts(now, { ...none, request: request({ signIn: true }) }, [])).toEqual({ endpoint: { ...now, auth: 'bearer' } });
    expect(applyDrafts(now, { ...none, form: form({ path: '/o' }) }, [])).toEqual({ endpoint: expect.objectContaining({ path: '/o', summary: 'New words', status: 200 }) as EndpointDef });
  });

  it.each([
    ['settings', { ...none, form: form({ path: 'orders' }) }, 'A path starts with "/" and has no spaces, "?" or "#".'],
    ['rules', { ...none, request: request({ example: '{' }) }, expect.stringMatching(/^The example body is not valid JSON: line 1, column 2/) as string],
    ['mock', { ...none, responses: responses('abc') }, 'Normal: the status is a number from 100 to 599.'],
  ] as const)('says which view needs a fix: %s', (view, drafts, problem) => {
    expect(applyDrafts(route, drafts, [])).toEqual({ view, problem });
  });
});

describe('W3a: a route saved again after the edits began', () => {
  it.each<[string, EndpointDef, RouteDrafts, boolean]>([
    ['no draft', route, none, false],
    ['the same route', route, { ...none, form: form({ path: '/o' }), request: request({ signIn: true }), responses: responses('202') }, false],
    ['a field of the draft', { ...route, auth: 'bearer' }, { ...none, request: request({ example: '1' }) }, true],
    ['the responses', { ...route, status: 200 } as EndpointDef, { ...none, responses: responses('202') }, true],
    ['the form', { ...route, summary: 'New' }, { ...none, form: form({ path: '/o' }) }, true],
    ['a field the draft does not have', { ...route, summary: 'New' }, { ...none, request: request({ signIn: true }) }, false],
  ])('%s', (_name, now, drafts, expected) => {
    expect(isBehind(now, drafts, [])).toBe(expected);
  });
});
