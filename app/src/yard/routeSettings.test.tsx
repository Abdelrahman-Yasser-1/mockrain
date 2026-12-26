import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { EndpointDef, EndpointType } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RouteForm } from '../mocks/RouteForm';
import { renderWithApi } from '../test/fakeApi';
import { FULL_COLLECTIONS } from '../test/presetRoutes';
import { routeEngine } from '../test/routeEngine';
import { ROUTE_SETTINGS } from './coverage';

/** The engine's own schema. The path is a value, so that the app's types never include the engine's. */
const SCHEMA = `file://${process.cwd()}/../engine/src/schema.ts`;
const { EndpointSchema } = (await import(/* @vite-ignore */ SCHEMA)) as { EndpointSchema: { options: { shape: Record<string, unknown> & { type: { value: EndpointType } } }[] } };
const kinds = EndpointSchema.options.map(({ shape }) => [shape.type.value, Object.keys(shape)] as const);

const shared = { id: 'x', method: 'GET', path: '/x' };
/** A route with this setting in use, where the field shows only then. */
const using: Readonly<Record<string, Record<string, unknown>>> = {
  crud: { collection: 'notes', action: 'list' },
  'crud.field': { action: 'values', field: 'kind' },
  'crud.countName': { action: 'count' },
  'crud.single': { action: 'get' },
  'crud.set': { action: 'create', method: 'POST' },
  'crud.partial': { action: 'update', method: 'PUT' },
  'crud.reply': { action: 'create', method: 'POST' },
  'crud.unknownFields': { action: 'create', method: 'POST' },
  'crud.deleteMarkers': { action: 'delete', method: 'DELETE' },
  'crud.successStatus': { action: 'create', method: 'POST' },
  auth: { action: 'login' },
  users: { action: 'get' },
  handler: { file: 'handlers/a.js' },
  'websocket.rules': { behavior: 'rules' },
};

describe('W3c-AC-3, N7-AC-1: every setting of a route has a place in the app', () => {
  it.each(kinds)('%s: the map names exactly the settings that the engine knows', (type, keys) => {
    expect([...new Set([...Object.keys(ROUTE_SETTINGS.all), ...Object.keys(ROUTE_SETTINGS[type])])].sort()).toEqual([...keys].sort());
  });

  it.each(kinds)('%s: each setting of Settings has its field there', (type) => {
    const settings = Object.entries({ ...ROUTE_SETTINGS.all, ...ROUTE_SETTINGS[type] });
    for (const [name, setting] of settings) {
      if (!('label' in setting)) continue;
      const endpoint = { ...shared, type, ...using[type], ...using[`${type}.${name}`] } as unknown as EndpointDef;
      const { api } = routeEngine({ name: 'x', collections: FULL_COLLECTIONS, endpoints: [endpoint] }, { 'GET /data/:name': () => ({ rows: [], total: 0, skip: 0, limit: 50 }) });
      const { unmount } = renderWithApi(
        <ToastProvider label="Notices" dismissLabel="Dismiss"><RouteForm backend="/b" definition={{ name: 'x', collections: FULL_COLLECTIONS, endpoints: [endpoint] }} mode={{ kind: 'edit', endpoint }} onCancel={vi.fn()} onSaved={vi.fn()} /></ToastProvider>,
        api,
      );
      expect(within(screen.getByRole('form')).queryAllByText(setting.label).length, `${name} as "${setting.label}"`).toBeGreaterThan(0);
      unmount();
    }
  });
});
