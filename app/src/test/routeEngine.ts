import { vi } from 'vitest';

import type { Api } from '../api/client';
import type { Definition, EndpointDef, HttpRequest, RequestEntry, ResponseFile, Scenario } from '../api/types';
import { adminRoutes, makeApi, reply, type RouteHandler } from './fakeApi';

const BUILT_IN: Record<string, Scenario> = { notFound: { status: 404 }, unauthorized: { status: 401 }, forbidden: { status: 403 }, rateLimited: { status: 429 }, serverError: { status: 500 }, unavailable: { status: 503 }, slow: {} };

/**
 * A small engine for the screens of Routes: it keeps the definition, the chosen responses, the hand-over of `then.after`,
 * the drafts and the request log, as the real one does. `changeOnDisk` is an editor, an agent or another window.
 */
export function routeEngine(start: Definition, routes: Record<string, RouteHandler> = {}) {
  let definition = structuredClone(start);
  let active: Readonly<Record<string, string>> = {};
  const handed = new Map<string, string | null>();
  const runs = new Map<string, number>();
  const log: RequestEntry[] = [];
  const puts: EndpointDef[] = [];
  const drafts: { endpointId: string; name?: string; scenario: Scenario }[] = [];
  const find = (id: string | undefined) => (definition.endpoints ?? []).find((item) => item.id === id);
  const restart = (id: string) => {
    handed.delete(id);
    runs.delete(id);
  };
  const pick = (id: string, name: string | null) => {
    active = Object.fromEntries([...Object.entries(active).filter(([key]) => key !== id), ...(name === null ? [] : [[id, name]])]) as Record<string, string>;
    restart(id);
  };
  const scenarioOf = (endpoint: EndpointDef, name: string): Scenario | undefined => endpoint.scenarios?.[name] ?? BUILT_IN[name];

  /** One request of the app, or of Send. */
  const request = (method: string, url: string, headers: readonly (readonly [string, string])[] = []): number => {
    const path = url.split('?')[0] ?? url;
    const endpoint = (definition.endpoints ?? []).find((item) => item.method === method && new RegExp(`^${item.path.replace(/:[A-Za-z]+/g, '[^/]+')}$`).test(path));
    if (endpoint === undefined) return 404;
    const draft = headers.some(([name]) => name === 'x-mockrain-draft') ? drafts.at(-1) : undefined;
    const { id } = endpoint;
    const next = handed.get(id);
    const picked = active[id];
    const name = draft !== undefined || next === null ? undefined : (next ?? picked);
    const scenario = draft?.scenario ?? (name === undefined ? undefined : scenarioOf(endpoint, name));
    const matchedBy = draft !== undefined ? 'header' : next !== undefined ? 'then' : name === undefined ? 'normal' : 'forced';
    const after = scenario?.then?.after;
    if (draft === undefined && name !== undefined && after !== undefined) {
      const run = (runs.get(id) ?? 0) + 1;
      runs.set(id, run);
      if (run >= after) handed.set(id, scenario?.then?.scenario ?? null);
    }
    const status = scenario?.status ?? ('status' in endpoint ? endpoint.status : undefined) ?? 200;
    log.push({ id: log.length + 1, at: new Date().toISOString(), method, url, status, ms: 2, matchedBy, ...(draft !== undefined ? { scenario: 'draft' } : name === undefined ? {} : { scenario: name }), req: { headers: {}, body: undefined }, res: { headers: {}, body: undefined } });
    return status;
  };

  const admin = adminRoutes({
    'GET /definition': () => definition,
    'GET /scenarios': () => ({ active, endpoints: [] }),
    'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
    'GET /users': () => ({ users: [], total: 0, skip: 0, limit: 100 }),
    'GET /runner/history': () => [],
    'GET /requests': (sent: HttpRequest) => log.filter((item) => item.id > Number(new URLSearchParams(sent.path.split('?')[1] ?? '').get('after') ?? 0)),
    'GET /endpoints/:id/request': () => ({ source: 'none' }),
    'PUT /endpoints/:id': (sent, { id }) => {
      const next = JSON.parse(sent.body ?? '{}') as EndpointDef;
      for (const scenario of Object.values(next.scenarios ?? {})) {
        const target = scenario.then?.scenario;
        if (target !== undefined && scenarioOf(next, target) === undefined) return reply({ detail: `There is no scenario named "${target}" on this endpoint or among the built-ins.` }, 400);
      }
      puts.push(next);
      definition = { ...definition, endpoints: (definition.endpoints ?? []).map((item) => (item.id === id ? next : item)) };
      if (id !== undefined) restart(id);
      return { hints: [] };
    },
    'PUT /scenarios/:id': (sent, { id = '' }) => {
      const { name } = JSON.parse(sent.body ?? '{}') as { name: string };
      const endpoint = find(id);
      if (endpoint === undefined || scenarioOf(endpoint, name) === undefined) return reply({ detail: 'Send { "name" } of a scenario that exists on a known endpoint.' }, 400);
      pick(id, name);
      return { ok: true, active };
    },
    'DELETE /scenarios/:id': (_sent, { id = '' }) => {
      pick(id, null);
      return { ok: true, active };
    },
    'POST /endpoints/:id/rotation/reset': () => ({ ok: true }),
    'POST /files/preview': (sent) => {
      const { file } = JSON.parse(sent.body ?? '{}') as { file: ResponseFile };
      const name = `${file.name ?? (['png', 'jpeg', 'svg'].includes(file.format) ? 'image' : 'document')}.${file.format}`;
      const shown = {
        png: { contentType: 'image/png', width: 800, height: 600, base64: 'QUJD' }, jpeg: { contentType: 'image/jpeg', width: 800, height: 600, base64: 'QUJD' }, svg: { contentType: 'image/svg+xml', width: 800, height: 600, base64: 'QUJD' },
        pdf: { contentType: 'application/pdf', pages: 1 }, docx: { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pages: 2 }, csv: { contentType: 'text/csv; charset=utf-8', rows: 100 }, txt: { contentType: 'text/plain; charset=utf-8', pages: 1 },
      }[file.format];
      return { problems: [], file: { name, size: 2048, ...shown } };
    },
    'POST /drafts': (sent) => {
      drafts.push(JSON.parse(sent.body ?? '{}') as (typeof drafts)[number]);
      return { token: 't1', header: 'x-mockrain-draft' };
    },
    ...routes,
  });
  const tryIt: Api['tryIt'] = vi.fn((_backend: string, sent: HttpRequest) => {
    const status = request(sent.method, sent.path, sent.headers ?? []);
    return Promise.resolve(reply({ status }, status));
  });
  return {
    api: makeApi({ admin, tryIt }),
    /** The chosen responses, by route. */
    get active() {
      return active;
    },
    pick,
    puts,
    drafts,
    log,
    request,
    route: (id: string) => find(id),
    changeOnDisk: (id: string, change: (endpoint: EndpointDef) => EndpointDef) => {
      definition = { ...definition, endpoints: (definition.endpoints ?? []).map((item) => (item.id === id ? change(item) : item)) };
      restart(id);
    },
  };
}
