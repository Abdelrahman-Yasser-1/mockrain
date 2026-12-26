import { describe, expect, it } from 'vitest';

import type { EndpointDef, RequestEntry } from '../api/types';
import { curlOf, forRoute, scenarioFromResponse, sentEntry, suggestedName, withScenario, type BuiltRequest } from './tryIt';

const checkout: EndpointDef = {
  id: 'post.checkout',
  type: 'static',
  method: 'POST',
  path: '/carts/:cartId/checkout',
  status: 201,
  auth: 'bearer',
  scenarios: { declined: { status: 402, body: { error: 'card_declined' } } },
  request: {
    params: { type: 'object', properties: { cartId: { type: 'string', example: 'crt_77' } } },
    query: { type: 'object', properties: { currency: { type: 'string', example: 'EGP' }, coupon: { type: 'string' } }, required: ['currency'] },
    headers: [{ name: 'Idempotency-Key', required: true, example: 'c0ffee-02' }, { name: 'X-Debug' }],
    example: { cardNumber: '4000' },
  },
};

const logged = (id: number, method: string, url: string, extra: Partial<RequestEntry> = {}): RequestEntry => ({
  id,
  at: '2026-12-13T10:00:00.000Z',
  method,
  url,
  status: 200,
  ms: 3,
  req: { headers: {}, body: undefined },
  res: { headers: {}, body: undefined },
  ...extra,
});

describe('the call of a route: cURL and the log', () => {
  it('AC-D1-45: cURL has every header, the ones that Send leaves out too', () => {
    const body = JSON.stringify({ cardNumber: '4000' });
    const built = {
      request: { method: 'POST', path: '/api/checkout?currency=EGP', headers: [['Content-Type', 'application/json']], body },
      path: '/api/checkout',
      leftOut: ['Idempotency-Key'],
      allHeaders: [['Idempotency-Key', 'c0ffee-02'], ['Content-Type', 'application/json']],
    } satisfies BuiltRequest;
    expect(curlOf(built, 'https://localhost:8556/')).toBe(
      `curl -X POST 'https://localhost:8556/api/checkout?currency=EGP' -H 'Idempotency-Key: c0ffee-02' -H 'Content-Type: application/json' --data-raw '${body}'`,
    );
    expect(curlOf({ ...built, request: { method: 'GET', path: '/items', headers: [], body: null }, allHeaders: [] }, 'https://localhost:8556')).toBe("curl 'https://localhost:8556/items'");
  });

  it('W4: a body that starts with @ is sent as it is, and never as a file of the person who runs the command', () => {
    const request = { method: 'POST', path: '/a', headers: [], body: '@/etc/hosts' } as const;
    expect(curlOf({ request: { ...request, headers: [] }, path: '/a', leftOut: [], allHeaders: [] }, 'http://x')).toBe("curl -X POST 'http://x/a' --data-raw '@/etc/hosts'");
  });

  it('AC-D1-46: finds the log entry of the request sent and the requests that reached the route', () => {
    const matches = forRoute(checkout, '/api');
    expect(matches(logged(1, 'POST', '/api/carts/crt_1/checkout?currency=EGP'))).toBe(true);
    expect(matches(logged(2, 'POST', '/api/carts/crt_1/checkout/'))).toBe(true);
    expect(matches(logged(3, 'GET', '/api/carts/crt_1/checkout'))).toBe(false);
    expect(matches(logged(4, 'POST', '/api/carts/a/b/checkout'))).toBe(false);
    expect(matches(logged(5, 'POST', '/carts/crt_1/checkout'))).toBe(false);
    const entries = [logged(7, 'POST', '/api/x?currency=EGP'), logged(9, 'POST', '/api/x?currency=USD'), logged(8, 'GET', '/api/x')];
    expect(sentEntry(entries, 6, 'POST', '/api/x')?.id).toBe(7);
    // The call before it was sent twice in a row, so its entry is known already.
    expect(sentEntry(entries, 6, 'POST', '/api/x', [7])?.id).toBe(9);
    expect(sentEntry(entries, 9, 'POST', '/api/x')).toBeUndefined();
  });

  it('AC-D1-47: turns what came back into a new response of the route, keeping its JSON body and own headers', () => {
    const entry = logged(3, 'POST', '/api/carts/crt_77/checkout', {
      scenario: 'declined',
      matchedBy: 'when',
      res: { headers: { 'content-type': 'application/json', 'x-request-id': 'r1', 'x-session': '[REDACTED]', date: 'today' }, body: undefined },
    });
    const names = Object.keys(checkout.scenarios ?? {});
    expect(suggestedName(402, entry, names)).toBe('declinedCopy');
    expect(suggestedName(402, undefined, [...names, 'status402'])).toBe('status4022');
    const made = scenarioFromResponse({ status: 402, body: '{"error":"card_declined"}' }, entry, 'declinedAgain', names);
    expect(made).toEqual({ scenario: { status: 402, body: { error: 'card_declined' }, headers: { 'x-request-id': 'r1' } } });
    if ('scenario' in made) {
      const next = withScenario(checkout, 'declinedAgain', made.scenario);
      expect(Object.keys(next.scenarios ?? {})).toEqual(['declined', 'declinedAgain']);
      expect(next).toMatchObject({ id: 'post.checkout', status: 201, request: checkout.request });
    }
    expect(scenarioFromResponse({ status: 204, body: '' }, undefined, 'empty', names)).toEqual({ scenario: { status: 204 } });
    expect(scenarioFromResponse({ status: 200, body: '<html>' }, undefined, 'page', names)).toEqual({ error: 'This response body is not JSON, and a response of a route sends JSON.' });
    expect(scenarioFromResponse({ status: 200, body: '{}' }, undefined, 'declined', names)).toEqual({ error: 'This route already has a response named "declined".' });
    expect(scenarioFromResponse({ status: 200, body: '{}' }, undefined, ' ', names)).toEqual({ error: 'A response needs a name.' });
  });
});
