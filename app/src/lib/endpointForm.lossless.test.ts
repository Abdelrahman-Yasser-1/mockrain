import { describe, expect, it } from 'vitest';

import type { CollectionDef, EndpointDef } from '../api/types';
import { FULL_COLLECTIONS, FULL_ROUTES, presetDefinition } from '../test/presetRoutes';
import { endpointFrom, formFrom, problemsOf } from './endpointForm';

/** What Settings writes when a route is opened and saved without an edit. */
const saved = (route: EndpointDef, collections: CollectionDef[]) => JSON.stringify(endpointFrom(formFrom(route, collections), route.id, route), null, 2);
const name = (route: EndpointDef) => `${route.method} ${route.path}`;

describe('W3c: a route that is opened and saved stays the same, byte for byte', () => {
  it.each(['mobile-app', 'shop-demo', 'crud-starter'] as const)('every route of the preset %s', async (id) => {
    const { endpoints = [], collections = [] } = await presetDefinition(id);
    expect(endpoints.length).toBeGreaterThan(4);
    for (const route of endpoints) {
      expect(saved(route, collections), name(route)).toBe(JSON.stringify(route, null, 2));
      expect(problemsOf(formFrom(route, collections)), name(route)).toEqual([]);
    }
  });

  it.each(FULL_ROUTES.map((route) => [route.id, route] as const))('a route with every setting: %s', (_id, route) => {
    expect(saved(route, FULL_COLLECTIONS)).toBe(JSON.stringify(route, null, 2));
    expect(problemsOf(formFrom(route, FULL_COLLECTIONS))).toEqual([]);
  });

  it('changes only the setting that was edited, in its place', () => {
    const [route] = FULL_ROUTES;
    if (route === undefined) throw new Error('no route');
    const made = endpointFrom({ ...formFrom(route, FULL_COLLECTIONS), path: '/news' }, route.id, route);
    expect(JSON.stringify(made)).toBe(JSON.stringify({ ...route, path: '/news' }));
  });
});
