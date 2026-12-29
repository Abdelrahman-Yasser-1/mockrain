import { describe, expect, it } from 'vitest';

import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { Definition, RequestEntry } from '../api/types';
import { responseLabel, routeOf, SENT_FROM, senderOf, sentFrom } from './calls';

const entry = (over: Partial<RequestEntry> = {}): RequestEntry => ({ id: 1, at: '2026-12-13T20:31:05.000Z', method: 'GET', url: '/api/notes', status: 200, ms: 3, matchedBy: 'normal', req: {}, res: {}, ...over });
const send = (source: RunnerHistoryRow['source']): RunnerHistoryRow => ({ id: 'a', at: '2026-12-13T20:31:05.000Z', source, request: { method: 'GET', url: '{{baseUrl}}/notes', headers: [] } });

describe('where a call was sent from', () => {
  it('W4-AC-1: names Requests, a route, a draft test, the share link or the app of the person', () => {
    const name = (item: RequestEntry, row?: RunnerHistoryRow) => SENT_FROM[sentFrom(item, row)];
    expect(name(entry(), send('request'))).toBe('Requests');
    expect(name(entry(), send('route'))).toBe('Route');
    expect(name(entry(), send('draft'))).toBe('Draft test');
    expect(name(entry(), send('other'))).toBe('Other');
    expect(name(entry({ source: 'shared' }))).toBe('Share link');
    expect(name(entry({ source: 'schema' }))).toBe('Mockrain');
    expect(name(entry())).toBe('Your app');
  });

  it('W4: names the device or the program that sent it, from its User-Agent', () => {
    const from = (agent: string) => senderOf({ 'User-Agent': agent });
    expect(from('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1')).toBe('iPhone, iOS 18.1');
    expect(from('Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/AP4A) Chrome/130 Mobile')).toBe('Pixel 9, Android 15');
    expect(from('okhttp/4.12.0')).toBe('Android app (okhttp/4.12.0)');
    expect(from('Shop/12 CFNetwork/1568.100.1 Darwin/24.0.0')).toBe('Apple app (Shop/12)');
    expect(from('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130 Safari/537.36')).toBe('Browser on a Mac');
    expect(from('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130')).toBe('Browser on Windows');
    expect(from('Mozilla/5.0 (X11; Linux x86_64) Firefox/140')).toBe('Browser on Linux');
    expect(from('curl/8.7.1')).toBe('curl/8.7.1');
    expect(from('x'.repeat(500))).toHaveLength(60);
    expect(senderOf({ accept: '*/*' })).toBeNull();
    expect(senderOf(undefined)).toBeNull();
  });
});

describe('the response that a call got', () => {
  it('W4: has the name that the route shows, or says who answered', () => {
    expect(responseLabel(entry({ status: 401, matchedBy: undefined }))).toBe('Backend');
    expect(responseLabel(entry())).toBe('Normal');
    expect(responseLabel(entry({ matchedBy: 'forced', scenario: 'serverError', status: 500 }))).toBe('Server error');
    expect(responseLabel(entry({ matchedBy: 'when', scenario: 'Card declined' }))).toBe('Card declined');
    expect(responseLabel(entry({ proxied: true, matchedBy: undefined }))).toBe('Passthrough');
    expect(responseLabel(entry({ matchedBy: undefined, status: 404 }))).toBe('No route');
    expect(responseLabel(entry({ req: { body: '[12 bytes captured by the inbox]' } }))).toBe('Captured');
  });
});

describe('the route of a call', () => {
  const definition = {
    name: 'shop',
    basePath: '/api',
    endpoints: [
      { id: 'one', type: 'static', method: 'GET', path: '/products/:id' },
      { id: 'search', type: 'static', method: 'GET', path: '/products/search' },
      { id: 'add', type: 'static', method: 'POST', path: '/products' },
      { id: 'hook', type: 'inbox', method: 'ANY', path: '/hook' },
    ],
  } as unknown as Definition;
  it('W4: is found by its method and path, and a written path wins over a parameter, as in the engine', () => {
    expect(routeOf(definition, 'GET', '/api/products/7?full=1')?.id).toBe('one');
    expect(routeOf(definition, 'GET', '/api/products/search')?.id).toBe('search');
    expect(routeOf(definition, 'POST', '/api/products')?.id).toBe('add');
    expect(routeOf(definition, 'PUT', '/api/hook')?.id).toBe('hook');
    expect(routeOf(definition, 'GET', '/products/7')).toBeUndefined();
    expect(routeOf(undefined, 'GET', '/api/products')).toBeUndefined();
  });
});
