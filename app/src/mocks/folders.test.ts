import { describe, expect, it } from 'vitest';

import type { EndpointDef } from '../api/types';
import { folderOf, foldersOf, matches, NO_FILTER, splitPath, type RouteFilter } from './folders';

const route = (method: string, path: string, more: Partial<EndpointDef> = {}): EndpointDef => ({ id: `${method} ${path}`, type: 'static', method, path, ...more }) as EndpointDef;

describe('W3a: the folder of a route', () => {
  it.each([
    [route('GET', '/products/:id', { tags: ['Shop front', 'x'] }), 'Shop front'],
    [route('GET', '/products/:id'), 'Products'],
    [route('GET', '/app-config'), 'App config'],
    [route('POST', '/graphql'), 'GraphQL'],
    // Names that every object of JavaScript has are names of routes too.
    [route('GET', '/constructor'), 'Constructor'],
    [route('GET', '/orders', { tags: ['__proto__'] }), '__proto__'],
    [route('GET', '/orders', { tags: ['order-items'] }), 'Order-items'],
    [route('GET', '/orders', { tags: ['iOS'] }), 'iOS'],
    [route('GET', '/orders', { tags: ['  '] }), 'Orders'],
    [route('GET', '/:tenant/users'), 'Users'],
    [route('GET', '/:id'), 'Other'],
    [route('GET', '/'), 'Other'],
    [route('GET', '*'), 'Other'],
  ])('%j is in %s', (endpoint, name) => {
    expect(folderOf(endpoint).name).toBe(name);
  });

  it('keeps the order of the backend file, puts one name in one folder, and Other last', () => {
    const list = [route('GET', '/'), route('GET', '/orders'), route('GET', '/products', { tags: ['Products'] }), route('GET', '/products/:id'), route('POST', '/orders')];
    expect(foldersOf(list).map((folder) => [folder.name, folder.routes.map((item) => item.id)])).toEqual([
      ['Orders', ['GET /orders', 'POST /orders']],
      ['Products', ['GET /products', 'GET /products/:id']],
      ['Other', ['GET /']],
    ]);
  });
});

describe('W3a: the filter', () => {
  const about = (last: number | null, pinned = false) => ({ last, pinned });
  const on = (part: Partial<RouteFilter>): RouteFilter => ({ ...NO_FILTER, ...part });
  const orders = route('POST', '/orders', { summary: 'Place an order' });
  it.each([
    [on({}), about(null), true],
    [on({ words: 'ord' }), about(null), true],
    [on({ words: 'post place' }), about(null), true],
    [on({ words: 'PLACE  /ord' }), about(null), true],
    [on({ words: 'get order' }), about(null), false],
    [on({ method: 'GET' }), about(null), false],
    [on({ status: '4xx' }), about(402), true],
    [on({ status: '4xx' }), about(200), false],
    [on({ status: 'none' }), about(null), true],
    [on({ status: 'none' }), about(200), false],
    [on({ pinned: true }), about(200), false],
    [on({ pinned: true, status: '2xx' }), about(200, true), true],
  ])('%j with %j: %s', (filter, facts, expected) => {
    expect(matches(orders, filter, facts)).toBe(expected);
  });
});

it('W3a: a long path keeps its last part in sight', () => {
  expect(splitPath('/catalog/products/:id/reviews')).toEqual(['/catalog/products/:id', '/reviews']);
  expect(splitPath('/products')).toEqual(['', '/products']);
  expect(splitPath('/')).toEqual(['', '/']);
  expect(splitPath('*')).toEqual(['', '*']);
});
