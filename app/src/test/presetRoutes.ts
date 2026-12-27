import type { CollectionDef, Definition, EndpointDef } from '../api/types';

/** The engine's presets, read as they are. The path is a value, so that the app's types never include the engine's. */
const PRESETS = `file://${process.cwd()}/../engine/src/presets.ts`;

/** What a preset writes to `backend.json`. */
export async function presetDefinition(id: 'mobile-app' | 'shop-demo' | 'crud-starter'): Promise<Definition> {
  const { presetBundle } = (await import(/* @vite-ignore */ PRESETS)) as { presetBundle: (id: string, name: string) => { definition: Definition } | undefined };
  const made = presetBundle(id, 'shop');
  if (made === undefined) throw new Error(`There is no preset "${id}".`);
  return JSON.parse(JSON.stringify(made.definition)) as Definition;
}

export const FULL_COLLECTIONS: CollectionDef[] = [
  {
    name: 'notes',
    fields: [
      { name: 'title', type: 'string', required: true },
      { name: 'read', type: 'boolean', default: false },
      { name: 'stars', type: 'number' },
      { name: 'kind', type: 'enum', enumValues: ['info', 'offer'] },
      { name: 'owner', type: 'number' },
    ],
  },
];

const scenarios = {
  late: { then: { after: 2, scenario: 'gone' }, delayMs: 20, status: 503, description: 'From the file', headers: { 'retry-after': '3' }, body: { b: 1, a: [2] } },
  gone: { when: [{ test: 'present', part: 'query', name: 'gone' }], status: 410 },
};
/** Files with every field, in an order of their own, and with the values that the engine uses anyway. */
const image = { name: 'p {{params.id}}', text: '', style: 'initials', height: '{{query.h}}', width: 300, format: 'svg', download: false, random: 'same', textColor: '#FFFFFF', colors: ['#112233', '#AABBCC'], bytes: 90_000 };
const paper = { title: 'Order', format: 'pdf', paper: 'a4', sideways: false, pages: '{{query.n}}', text: 'One\nTwo', random: 'each-request', download: true };
const common = {
  aliases: ['/old'],
  tags: ['Extra', 'second'],
  summary: ' A note with spaces ',
  latency: { maxMs: 90, minMs: 10 },
  network: { timeoutMs: 100, preset: 'timeout' },
  faults: { failureRate: 0.125, rateLimit: { perSeconds: 7, requests: 3 }, failureBody: { no: true } },
  wrap: 'none',
  rotation: 'sequential',
  importedFrom: 'abc',
};

/** One route of each kind with every setting the engine has for it, some in an unusual order, as a person can write them. */
export const FULL_ROUTES = [
  {
    ...common, type: 'crud', id: 'list', collection: 'notes', action: 'list', method: 'GET', path: '/notes', auth: 'bearer', listShape: 'cursor', defaultLimit: 12, searchFields: ['title'],
    hiddenFields: ['stars'], unknownFields: 'strip', deleteMarkers: false, successStatus: 206, ownerField: 'owner', media: 'object', where: { read: false, kind: null }, headers: { 'x-b': '1', 'x-a': '2' }, scenarios,
  },
  { id: 'read', type: 'crud', collection: 'notes', action: 'update', method: 'POST', path: '/notes/:id/read', set: { read: true, stars: 5 }, reply: 'success' },
  { id: 'one', type: 'crud', collection: 'notes', action: 'update', method: 'PUT', path: '/note', auth: 'bearer', ownerField: 'owner', single: true, partial: true },
  { id: 'values', type: 'crud', collection: 'notes', action: 'values', field: 'kind', method: 'GET', path: '/kinds' },
  { id: 'count', type: 'crud', collection: 'notes', action: 'count', countName: 'unread', where: { read: false }, method: 'GET', path: '/unread' },
  { id: 'all', type: 'crud', collection: 'notes', action: 'updateAll', set: { read: true }, reply: 'success', method: 'POST', path: '/read-all' },
  {
    ...common, body: null, status: 202, type: 'static', id: 'fixed', path: '/fixed', method: 'PATCH', headers: { b: '1', a: '2' }, scenarios,
    request: {
      invalidRequests: 'reject', missingHeaders: 'log', bodyRequired: true, example: { z: 1, a: 2 }, headers: [{ name: 'X-App' }, { required: true, name: 'X-Two', example: '2' }],
      body: { type: 'object', required: ['z'], properties: { z: { type: 'number' } } }, query: { type: 'object' }, params: { type: 'object' },
    },
  },
  { file: image, id: 'photo', type: 'static', path: '/photo/:id', method: 'GET', scenarios: { paper: { delayMs: 5, file: paper }, table: { file: { rows: 9, format: 'csv', text: 'id' }, status: 201 } } },
  { ...common, id: 'code', method: 'POST', path: '/auth/reset', type: 'auth', action: 'resetPassword' },
  { id: 'person', method: 'GET', path: '/users/:id', type: 'users', action: 'get', auth: 'bearer' },
  { id: 'up', maxBytes: 200_000, type: 'upload', method: 'POST', path: '/up' },
  { id: 'down', type: 'download', method: 'GET', path: '/down/:id' },
  { id: 'run', type: 'handler', method: 'GET', path: '/run', file: 'handlers/deep/run.mjs' },
  {
    id: 'gql', type: 'graphql', method: 'POST', path: '/graphql', schema: { hiddenFields: ['notes.owner'], collections: ['notes'], sdl: 'extend type Query { a: Int }\n' }, resolvers: { 'Query.a': { static: 1 } }, maxQueryBytes: 500, requireAuth: ['Query.a'],
    maxOperationsPerConnection: 2, initTimeoutMs: 900, maxConnections: 3, maxConnectionsPerIp: 1, pingIntervalMs: 0, maxBufferedBytes: 4096, maxDepth: 3, maxFields: 9, introspection: false,
  },
  {
    id: 'ws', type: 'websocket', method: 'GET', path: '/ws', rules: [{ reply: 'b', match: { type: 'a' }, delayMs: 5 }], behavior: 'echo', on: ['notes.*'], onConnect: 'hi', subprotocols: ['chat.v1'], maxPayloadBytes: 1000,
    maxConnections: 3, maxConnectionsPerIp: 1, pingIntervalMs: 10, maxBufferedBytes: 4096,
  },
  { id: 'sse', type: 'sse', method: 'GET', path: '/sse', script: [{ data: 1, event: 'a' }], on: ['*'], retryMs: 1, heartbeatMs: 2, idleTimeoutMs: 3, maxConnections: 4, maxConnectionsPerIp: 5, bufferSize: 6 },
  { id: 'inbox', type: 'inbox', method: 'ANY', path: '/hook', status: 202, body: 'ok', headers: { 'x-a': '1' }, keep: 20, auth: 'none' },
  { id: 'inbox2', type: 'inbox', path: '/hook2' },
] as unknown as EndpointDef[];
