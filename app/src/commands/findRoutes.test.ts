import { expect, it, vi } from 'vitest';

import { findRoutes, type RouteResult } from './findRoutes';

const route = (method: string, path: string): RouteResult => ({ id: `${method} ${path}`, title: `${method} ${path}`, group: 'Routes', run: vi.fn(), enabled: true, method, path }) as unknown as RouteResult;
const ROUTES = [route('GET', '/products/search'), route('GET', '/shop/products'), route('GET', '/products'), route('POST', '/products')];

it('W5-AC-3: the path itself comes first, with or without its slash, then the paths that start with it', () => {
  for (const typed of ['/products', 'products', 'Products '])
    expect(findRoutes(ROUTES, typed).map(({ id }) => id), typed).toEqual(['GET /products', 'POST /products', 'GET /products/search', 'GET /shop/products']);
});
