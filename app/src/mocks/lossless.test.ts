import { describe, expect, it } from 'vitest';

import type { EndpointDef } from '../api/types';
import { FULL_COLLECTIONS, FULL_ROUTES, presetDefinition } from '../test/presetRoutes';
import { applyDrafts } from './drafts';
import { requestFields, withDraft, parseExample } from './request';
import { draftOf, renameItem, withResponses } from './responses';
import { formFrom } from '../lib/endpointForm';

const text = (value: unknown) => JSON.stringify(value, null, 2);
const saved = (route: EndpointDef): EndpointDef[] => {
  const { signIn, headers, example } = requestFields(route);
  const parsed = parseExample(example);
  return [
    withResponses(route, draftOf(route)),
    withDraft(route, { signIn, headers, example: parsed !== undefined && 'value' in parsed ? parsed.value : undefined }),
  ];
};

describe('W3c: Mock response and Rules write only what was edited', () => {
  it.each(['mobile-app', 'shop-demo'] as const)('every route of the preset %s, byte for byte', async (id) => {
    for (const route of (await presetDefinition(id)).endpoints ?? []) for (const made of saved(route)) expect(text(made), route.id).toBe(text(route));
  });

  it.each(FULL_ROUTES.map((route) => [route.id, route] as const))('a route with every setting: %s', (_id, route) => {
    for (const made of saved(route)) expect(text(made)).toBe(text(route));
  });

  it('three unsaved edits in one save change three settings', () => {
    const route = FULL_ROUTES.find((item) => item.id === 'fixed') as EndpointDef & { type: 'static' };
    const [form, request, responses] = [formFrom(route, FULL_COLLECTIONS), requestFields(route), draftOf(route)];
    const made = applyDrafts(
      route,
      {
        form: { base: form, edited: { ...form, path: '/new' } },
        request: { base: request, edits: { example: '{"z":2}' } },
        responses: { base: responses, edited: { ...responses, items: renameItem(responses.items, 'saved:gone', 'left') } },
      },
      FULL_COLLECTIONS,
    );
    const { late, gone } = route.scenarios ?? {};
    expect(text(made)).toBe(text({ endpoint: { ...route, path: '/new', request: { ...route.request, example: { z: 2 } }, scenarios: { late: { ...late, then: { after: 2, scenario: 'left' } }, left: gone } } }));
  });
});
