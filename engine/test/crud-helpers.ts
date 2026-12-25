import type { RunningBackend, StartOptions } from '../src/app.ts';
import type { BackendEvent } from '../src/events.ts';
import { DefinitionError, parseBackend, type BackendInput } from '../src/schema.ts';

import { serve } from './helpers.ts';

type RouteInput = NonNullable<BackendInput['endpoints']>[number];

/** A route of the `alerts` table that only its owner sees. */
export const mine = (route: Record<string, unknown>): RouteInput =>
  ({ id: `${String(route.method)} ${String(route.path)}`, type: 'crud', collection: 'alerts', auth: 'bearer', ownerField: 'owner', ...route }) as RouteInput;
/** The same without an owner or a sign-in. */
export const open = (route: Record<string, unknown>): RouteInput => ({ id: `${String(route.method)} ${String(route.path)}`, type: 'crud', collection: 'alerts', ...route }) as RouteInput;

export const RIVER = 1;
export const OCEAN = 2;

/** Alerts 1, 2 and 4 belong to river, 3 to ocean. */
const seed = [
  { owner: RIVER, title: 'One', topic: 'news' },
  { owner: RIVER, title: 'Two', topic: 'sale', read: true },
  { owner: OCEAN, title: 'Three', topic: 'news' },
  { owner: RIVER, title: 'Four', topic: '' },
];

export const alerts = (routes: RouteInput[], extra: Partial<BackendInput> = {}): BackendInput => ({
  name: 'Alerts',
  auth: { seedUsers: ['river', 'ocean'].map((username) => ({ username, password: 'pass1234' })) },
  collections: [
    {
      name: 'alerts',
      fields: [
        { name: 'owner', type: 'number' },
        { name: 'title', type: 'string', required: true },
        { name: 'topic', type: 'string' },
        { name: 'read', type: 'boolean', required: true, default: false },
        { name: 'readAt', type: 'date' },
        { name: 'code', type: 'string', unique: true },
        { name: 'meta', type: 'json' },
      ],
      seed,
    },
  ],
  endpoints: [{ id: 'login', type: 'auth', action: 'login', method: 'POST', path: '/login' }, ...routes],
  ...extra,
});

export interface Answer {
  status: number;
  body: Record<string, unknown>;
}
export type Call = (request: string, body?: unknown) => Promise<Answer>;

export interface Rig {
  backend: RunningBackend;
  url: string;
  guest: Call;
  river: Call;
  ocean: Call;
  /** Every data event since the start, in order. */
  events: BackendEvent[];
  /** A row as it is in the database. */
  row: (id: number) => Record<string, unknown> | undefined;
}

export async function start(definition: BackendInput, options: StartOptions = {}): Promise<Rig> {
  const { backend, url } = await serve(definition, { adminListener: false, ...options });
  const caller = (token?: string): Call => async (request, body) => {
    const [method = '', path = ''] = request.split(' ');
    const response = await fetch(url + path, {
      method,
      headers: { ...(token === undefined ? {} : { authorization: `Bearer ${token}` }), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };
  const guest = caller();
  const signIn = async (username: string): Promise<Call> => caller(String((await guest('POST /login', { username, password: 'pass1234' })).body.accessToken));
  const events: BackendEvent[] = [];
  const rig = { backend, url, guest, river: await signIn('river'), ocean: await signIn('ocean'), events, row: (id: number) => backend.engine.store.get('alerts', id) };
  backend.engine.events.on((event) => events.push(event));
  return rig;
}

/** The problems of a definition, as `path: message` lines. */
export function issuesOf(definition: unknown): string[] {
  try {
    parseBackend(definition);
    return [];
  } catch (error) {
    if (error instanceof DefinitionError) return error.issues.map((issue) => `${issue.path}: ${issue.message}`);
    throw error;
  }
}

/** The problems of one route of the `alerts` table, without the place of the route in the file. */
export const problemsOf = (route: RouteInput, extra: Partial<BackendInput> = {}): string => issuesOf(alerts([route], extra)).map((issue) => issue.replace('endpoints[1].', '')).join('\n');
