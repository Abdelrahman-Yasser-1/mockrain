import type { Api } from '../api/client';
import type { TeamApi } from '../api/team';
import type { BackendStatus, RequestEvent } from '../api/types';
import type { Where } from '../yard/coverage';
import { AREAS, initialSignalState, saveSignalState, signalReducer, type Area, type Place } from '../yard/signalStore';
import { Window } from '../yard/Window';
import { adminRoutes, makeApi, renderWithApi, RUNNING, STOPPED, type RouteHandler } from './fakeApi';

const definition = {
  name: 'shop',
  basePath: '/api',
  port: 8556,
  https: true,
  auth: { accessTtlMin: 30, refreshTtlDays: 30, seedUsers: [] },
  cors: { origins: ['http://localhost:5173'], credentials: false, maxAge: 600 },
  faults: { failureRate: 0, failureStatus: 500 },
  collections: [{ name: 'products', rows: 1, fields: [{ name: 'title', type: 'string' }] }],
  endpoints: [
    { id: 'get.products', type: 'crud', method: 'GET', path: '/products', collection: 'products', action: 'list' },
    { id: 'graphql', type: 'graphql', method: 'POST', path: '/graphql' },
    { id: 'live.orders', type: 'websocket', method: 'GET', path: '/live/orders' },
    { id: 'stripe', type: 'inbox', method: 'POST', path: '/inbox/stripe' },
  ],
};
const contentType = { name: 'article', label: 'Article', entries: 0, fields: [{ name: 'title', type: 'string', required: true }] };
const requests: RequestEvent['entry'][] = [
  {
    id: 1,
    at: new Date().toISOString(),
    method: 'GET',
    url: '/api/products',
    status: 200,
    ms: 4,
    matchedBy: 'normal',
    requestIssues: [{ path: '$.title', message: 'must be a string' }],
    req: { headers: {} },
    res: { body: [] },
  },
  { id: 2, at: new Date().toISOString(), method: 'POST', url: '/api/inbox/stripe', status: 200, ms: 2, req: { headers: {}, body: '[14 bytes captured by the inbox]' }, res: { body: { ok: true } } },
];

/** One request the capture route kept. */
const captured = { id: 7, endpointId: 'stripe', at: new Date().toISOString(), method: 'POST', path: '/api/inbox/stripe', size: 11, status: 200 };
const unused = () => Promise.reject(new Error('Not in this test'));
const team: TeamApi = {
  me: () =>
    Promise.resolve({
      publicOrigin: null,
      account: { id: 1, email: 'admin@example.test', name: 'Admin', owner: false, disabled: false, totp: false, recoveryCodesLeft: 0, invitePending: false, createdAt: '2026-01-01', lastLoginAt: null },
      memberships: [{ backendId: RUNNING.path, role: 'admin' }],
    }),
  changePassword: unused,
  totpSetup: unused,
  totpEnable: unused,
  totpDisable: unused,
  newRecoveryCodes: unused,
  members: () => Promise.resolve([]),
  invite: unused,
  setRole: unused,
  removeMember: unused,
  resetTotp: unused,
  resetLink: unused,
  accounts: () => Promise.resolve([]),
  setDisabled: unused,
  apiKeys: () => Promise.resolve([]),
  createApiKey: unused,
  revokeApiKey: unused,
  audit: () => Promise.resolve({ entries: [], total: 0 }),
};

/** One running, stopped or failed backend with everything its places read, at the place or the page asked for. */
export function openWindow(where: Where | Area, more: Readonly<{ routes?: Record<string, RouteHandler>; api?: Partial<Api> }> = {}) {
  const backend: BackendStatus = where === 'stopped' ? STOPPED : where === 'error' ? { ...STOPPED, state: 'error', error: 'Port 8556 is in use' } : RUNNING;
  const area = AREAS.find((item) => item === where) ?? null;
  const place = where === 'home' || AREAS.some((item) => item === where) ? null : where === 'stopped' || where === 'error' ? 'mocks' : where === 'team' ? 'settings' : (where as Place);
  if (place !== null) saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: backend.path, place }));
  if (area !== null) saveSignalState(signalReducer(initialSignalState(), { type: 'area', area }));
  let push: (event: RequestEvent) => void = () => undefined;
  const api = makeApi({
    ...(where === 'team' ? { team } : {}),
    listBackends: () => Promise.resolve([backend]),
    onRequest: (handler) => {
      push = handler;
      return Promise.resolve(() => undefined);
    },
    subscribeRequests: (path) => {
      for (const entry of requests) push({ backend: path, entry });
      return Promise.resolve();
    },
    engineLog: () => Promise.resolve(['{"level":30,"msg":"engine started"}']),
    admin: adminRoutes({
      'GET /definition': () => definition,
      'GET /scenarios': () => ({ active: {}, endpoints: [] }),
      'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
      'GET /collections': () => definition.collections,
      'GET /data/products': () => ({ rows: [{ id: 1, title: 'Lamp' }], total: 1, skip: 0, limit: 50 }),
      'GET /users': () => ({ users: [], total: 0, skip: 0, limit: 100 }),
      'GET /sessions': () => ({ sessions: [] }),
      'GET /media': () => ({ items: [], total: 0, skip: 0, limit: 60 }),
      'GET /media/usage': () => ({ files: 0, bytes: 0, maxBytes: 1 }),
      'GET /content/config': () => ({ mount: '/content', locales: ['en', 'ar'], defaultLocale: 'en', versionsKept: 10 }),
      'GET /content/types': () => [contentType],
      'GET /content/entries': () => ({ items: [], total: 0, skip: 0, limit: 200 }),
      'GET /oauth': () => ({ enabled: false, provider: 'google', clients: [], endpoints: { issuer: '', authorizationEndpoint: '', tokenEndpoint: '', userinfoEndpoint: '', jwksUri: '', discovery: '' } }),
      'GET /push': () => ({ apns: { configured: false }, fcm: { configured: false }, history: [] }),
      'GET /webhooks': () => [],
      'GET /inbox': () => ({ entries: [captured] }),
      'GET /inbox/:id': () => ({ ...captured, query: '', headers: { 'content-type': 'application/json' }, body: '{"ok":true}', encoding: 'utf8', curl: 'curl -X POST http://localhost/api/inbox/stripe' }),
      'GET /settings/network': () => ({ network: { preset: 'instant' }, latency: {}, testMode: false }),
      'GET /settings/faults': () => ({ faults: { failureRate: 0 } }),
      ...more.routes,
    }),
    ...more.api,
  });
  renderWithApi(<Window />, api);
}
