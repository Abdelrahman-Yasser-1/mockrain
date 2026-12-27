import type { Definition, EndpointDef } from '../api/types';

type Row = Record<string, unknown>;
/** What is known of the data behind a route: rows of its table, or the body of its last response. */
export type Known = Readonly<{ rows?: readonly Row[]; total?: number; last?: unknown }>;

const SHOWN = 3;
const USER = { id: 1, username: 'mona', email: 'mona@example.com', firstName: 'Mona', lastName: 'Ali', gender: '', image: '' };
const TOKENS = { accessToken: '…', refreshToken: '…' };
const FILE = { id: '…', url: '/media/…', name: 'photo.png', mime: 'image/png', size: 20480 };

const distinct = (values: readonly unknown[]) =>
  [...new Set(values.filter((value) => value !== null && value !== undefined && value !== ''))].sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))));

function crudExample(endpoint: Extract<EndpointDef, { type: 'crud' }>, { rows, total = 0 }: Known): unknown {
  if (rows === undefined) return undefined;
  const where = Object.entries(endpoint.where ?? {});
  const mine = rows.filter((row) => where.every(([field, value]) => row[field] === value));
  // Only the rows that were read can be counted here once some are left out.
  const count = mine.length === rows.length ? total : mine.length;
  // A person's only row needs no id, and it is always theirs.
  const hidden = new Set([...(endpoint.hiddenFields ?? []), ...(endpoint.single === true ? ['id', endpoint.ownerField ?? 'id'] : [])]);
  const show = (row: Row): Row => Object.fromEntries(Object.entries(row).filter(([field]) => !hidden.has(field)));
  const [first] = mine;
  switch (endpoint.action) {
    case 'list': {
      const shown = mine.slice(0, SHOWN).map(show);
      if (endpoint.listShape === 'paged') return { items: shown, total: count, page: 1, pageSize: endpoint.defaultLimit ?? 30 };
      if (endpoint.listShape === 'cursor') return { [endpoint.collection]: shown, next: count > shown.length ? (mine[shown.length - 1]?.id ?? null) : null };
      return { [endpoint.collection]: shown, total: count, skip: 0, limit: shown.length };
    }
    case 'count':
      return { [endpoint.countName ?? 'count']: count };
    case 'values':
      return distinct(mine.map((row) => row[endpoint.field ?? '']));
    case 'updateAll':
      return endpoint.reply === 'success' ? { success: true } : { updated: count };
    case 'get':
      return first === undefined ? undefined : show(first);
    default:
      if (endpoint.reply === 'success') return { success: true };
      if (first === undefined) return undefined;
      return { ...show({ ...first, ...endpoint.set }), ...(endpoint.action === 'delete' && endpoint.deleteMarkers !== false ? { isDeleted: true, deletedOn: '2026-01-31T09:00:00.000Z' } : {}) };
  }
}

function authExample(action: string): unknown {
  switch (action) {
    case 'login':
      return { ...USER, ...TOKENS };
    case 'refresh':
      return TOKENS;
    case 'me':
    case 'updateMe':
    case 'register':
    case 'photo':
      return USER;
    case 'otpResend':
      return { success: true, retryAfterSec: 30 };
    default:
      return { success: true };
  }
}

/** An example of what a route sends as Normal, before the success wrapper. `undefined` when it cannot be known yet. */
export function normalExample(endpoint: EndpointDef, known: Known): unknown {
  switch (endpoint.type) {
    case 'crud':
      return crudExample(endpoint, known);
    case 'static':
    case 'inbox':
      return endpoint.body;
    case 'auth':
      return authExample(endpoint.action);
    case 'users':
      return USER;
    case 'upload':
      return endpoint.multiple === true ? { files: [FILE] } : FILE;
    case 'graphql':
      return known.last ?? { data: {} };
    default:
      return known.last;
  }
}

/** A template with its dynamic values filled from `values`. One that is not there stays as it is written. */
function fill(template: unknown, values: Readonly<Record<string, unknown>>): unknown {
  if (typeof template === 'string') {
    const whole = /^\{\{\s*([\w.]+)\s*\}\}$/.exec(template)?.[1];
    if (whole !== undefined && Object.hasOwn(values, whole)) return values[whole];
    return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (text, name: string) => {
      const value = Object.hasOwn(values, name) ? values[name] : undefined;
      return typeof value === 'string' || typeof value === 'number' ? String(value) : text;
    });
  }
  if (Array.isArray(template)) return template.map((item) => fill(item, values));
  if (typeof template !== 'object' || template === null) return template;
  return Object.fromEntries(Object.entries(template).map(([key, value]) => [key, fill(value, values)]));
}

/** What the backend puts around a successful body of this route, or `undefined` for nothing. */
export function wrapperOf(definition: Definition, endpoint: EndpointDef): unknown {
  const wrap = endpoint.wrap ?? 'inherit';
  if (wrap === 'none') return undefined;
  return wrap === 'inherit' ? definition.responses?.success : definition.responseTemplates?.[wrap]?.body;
}
/** A successful body as the app gets it. */
export function wrapped(definition: Definition, endpoint: EndpointDef, body: unknown): unknown {
  const wrapper = wrapperOf(definition, endpoint);
  return wrapper === undefined ? body : fill(wrapper, { body });
}

/** The reasons as the engine words them (`engine/src/shared/problem.ts`). */
const TITLES: Readonly<Record<number, string>> = {
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 409: 'Conflict',
  422: 'Unprocessable Content', 429: 'Too Many Requests', 500: 'Internal Server Error', 503: 'Service Unavailable',
};
/** What the backend sends for an error that has no body of its own. */
export function errorExample(definition: Definition, status: number): unknown {
  const message = TITLES[status] ?? 'Error';
  const error = definition.responses?.error;
  if (error?.format === 'dummyjson') return { message };
  if (error?.format === 'custom' && error.template !== undefined) return fill(error.template, { status, message, errors: [] });
  return { type: 'about:blank', title: message, status, message };
}
