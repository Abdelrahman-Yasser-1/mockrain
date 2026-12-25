import type { FieldIssue } from './shared/problem.ts';

import { MAX_CURSOR_LIMIT } from './constants.ts';
import { jsonReply, problemReply, readJson, type Reply } from './http.ts';
import type { Handler } from './router.ts';
import type { Collection, CrudEndpoint, Field } from './schema.ts';
import { Store, UniqueViolationError, type Filter, type ListQuery, type Row } from './store.ts';
import { isPlainObject, validateRecord, type Validated, type WriteMode } from './values.ts';

/** Query parameters with a meaning of their own; a field with one of these names cannot be filtered on. */
const RESERVED = new Set(['limit', 'skip', 'page', 'pageSize', 'sort', 'sortBy', 'order', 'q']);

const invalid = (errors: FieldIssue[]): Reply =>
  problemReply(400, { detail: `${errors[0]?.path ?? 'body'}: ${errors[0]?.message ?? 'Invalid request.'}`, errors });

/** A whole number from a query value, or undefined when it is not one. */
function whole(value: string): number | undefined {
  return /^\d{1,9}$/.test(value) ? Number(value) : undefined;
}

function parseId(raw: string | undefined): number | undefined {
  return raw !== undefined && /^[1-9]\d{0,14}$/.test(raw) ? Number(raw) : undefined;
}

function filterValue(field: Field, raw: string): string | number | undefined {
  switch (field.type) {
    case 'number': {
      const value = Number(raw);
      return raw.trim() !== '' && Number.isFinite(value) ? value : undefined;
    }
    case 'relation':
      return parseId(raw);
    case 'boolean':
      return raw === 'true' ? 1 : raw === 'false' ? 0 : undefined;
    case 'json':
      return undefined;
    default:
      return raw;
  }
}

/** What a crud endpoint needs from the engine to show and check `media` fields. */
export interface CrudServices {
  mediaRecord(id: string): { id: string; originalName: string; mime: string; size: number } | undefined;
  mediaUrl(id: string, origin?: string): string;
  /** The backend sets `invalidStatus`, so an id that is no number is a wrong request and not a missing row. */
  checkIds: boolean;
}

/** Builds the request handler of one crud endpoint. It captures the definition it was built from. */
export function crudHandler(endpoint: CrudEndpoint, collection: Collection, store: Store, now: () => Date, services: CrudServices): Handler {
  const hidden = new Set(endpoint.hiddenFields);
  const single = endpoint.single === true;
  const visibleFields = collection.fields.filter((field) => !hidden.has(field.name) && !(single && field.name === endpoint.ownerField));
  const visibleNames = new Map(visibleFields.map((field) => [field.name, field]));
  const searchFields = (endpoint.searchFields ?? collection.fields.filter((f) => f.type === 'string' || f.type === 'enum').map((f) => f.name)).filter(
    (name) => !hidden.has(name),
  );
  const owner = endpoint.ownerField;
  const showMedia = (id: unknown, origin: string | undefined): unknown => {
    if (typeof id !== 'string' || endpoint.media === 'id') return id;
    const url = services.mediaUrl(id, origin);
    if (endpoint.media === 'url') return url;
    const record = services.mediaRecord(id);
    return record === undefined ? { id, url } : { id, url, name: record.originalName, mime: record.mime, size: record.size };
  };
  const show = (row: Record<string, unknown>, origin?: string): Record<string, unknown> => {
    const out: Record<string, unknown> = single ? {} : { id: row.id };
    for (const field of visibleFields) out[field.name] = field.type === 'media' ? showMedia(row[field.name], origin) : row[field.name];
    return out;
  };
  /** What a write responds with. */
  const written = (status: number, body: Record<string, unknown>): Reply => jsonReply(status, endpoint.reply === 'success' ? { success: true } : body);
  const mediaExists = (id: string): boolean => services.mediaRecord(id) !== undefined;
  const exists = (name: string, id: number): boolean => store.has(name, id);
  /** Checks what a write sends. The fixed values and the caller as owner replace what the request says about those fields. */
  const check = (sent: unknown, mode: WriteMode, userId: number | undefined): Validated => {
    const body = sent === undefined && endpoint.set !== undefined ? {} : sent;
    const forced = { ...endpoint.set, ...(owner === undefined || userId === undefined ? {} : { [owner]: userId }) };
    return validateRecord(collection, isPlainObject(body) ? { ...body, ...forced } : body, { mode, unknownFields: endpoint.unknownFields, exists, mediaExists });
  };
  /** The rows this route may see: its fixed filters, and only the caller's own. */
  const scope = (userId: number | undefined): Filter[] => [
    ...Object.entries(endpoint.where ?? {}).map(([field, value]) => ({ field, value })),
    ...(owner === undefined || userId === undefined ? [] : [{ field: owner, value: userId }]),
  ];
  const notFound = (raw: string | undefined): Reply =>
    problemReply(404, { detail: `${collection.name} with id '${raw ?? ''}' not found.` });

  /** The caller's one row. Nothing is saved yet when it is missing, so it shows the defaults of the fields. */
  const ownRow = (userId: number | undefined): Row | undefined => store.first(collection.name, scope(userId));
  const unsaved = (): Record<string, unknown> => Object.fromEntries(collection.fields.map((field) => [field.name, field.default ?? null]));

  /** Saves the caller's one row: made with the defaults the first time, then changed. One transaction, so there is never a second row. */
  function saveOwn(sent: unknown, userId: number | undefined): Row | FieldIssue[] {
    return store.transaction(() => {
      const row = ownRow(userId);
      const checked = check(sent, row === undefined ? 'create' : 'patch', userId);
      if (checked.issues.length > 0) return checked.issues;
      return row === undefined ? store.insert(collection.name, checked.values) : (store.update(collection.name, row.id, checked.values) ?? row);
    });
  }

  /** What a list request asks for besides its page: the filters and the search, inside what the route may see. */
  function filters(query: URLSearchParams, userId: number | undefined, errors: FieldIssue[]): Pick<ListQuery, 'where' | 'search'> {
    const where: Filter[] = [];
    for (const [key, raw] of query) {
      if (RESERVED.has(key) || (key === 'before' && endpoint.listShape === 'cursor')) continue;
      const field = visibleNames.get(key);
      if (field === undefined) continue;
      const value = filterValue(field, raw);
      if (value === undefined) errors.push({ path: `query.${key}`, message: `"${raw}" is not a valid ${field.type} value.` });
      else where.push({ field: key, value });
    }
    const text = query.get('q');
    return { where: [...where, ...scope(userId)], ...(text === null || text === '' ? {} : { search: { fields: searchFields, text } }) };
  }

  /** `{ <collection>: [...], next }`, newest first. The order is fixed: only an id keeps its place when its row changes or goes. */
  function cursorList(query: URLSearchParams, userId: number | undefined, origin: string | undefined): Reply {
    const errors: FieldIssue[] = [];
    for (const name of ['sort', 'sortBy', 'order', 'skip', 'page', 'pageSize']) {
      if (query.has(name)) errors.push({ path: `query.${name}`, message: 'This list is always newest first and pages with "before". For another order or page numbers, use the list shape "dummyjson" or "paged".' });
    }
    const sentLimit = query.get('limit');
    const limit = sentLimit === null ? endpoint.defaultLimit : (whole(sentLimit) ?? 0);
    if (limit < 1 || limit > MAX_CURSOR_LIMIT) errors.push({ path: 'query.limit', message: `Must be a whole number from 1 to ${String(MAX_CURSOR_LIMIT)}.` });
    const sentBefore = query.get('before');
    const before = sentBefore === null ? undefined : parseId(sentBefore);
    if (sentBefore !== null && before === undefined) errors.push({ path: 'query.before', message: 'Must be the "next" of an earlier page: a whole number, 1 or more.' });
    const matching = filters(query, userId, errors);
    if (errors.length > 0) return invalid(errors);
    const { rows, more } = store.newest(collection.name, { ...matching, limit, ...(before === undefined ? {} : { before }) });
    return jsonReply(200, { [collection.name]: rows.map((row) => show(row, origin)), next: more ? (rows.at(-1)?.id ?? null) : null });
  }

  function list(query: URLSearchParams, userId: number | undefined, origin: string | undefined): Reply {
    const errors: FieldIssue[] = [];
    const number = (name: string): number | undefined => {
      const raw = query.get(name);
      if (raw === null) return undefined;
      const value = whole(raw);
      if (value === undefined) errors.push({ path: `query.${name}`, message: 'Must be a whole number, 0 or more.' });
      return value;
    };
    const pageParam = number('page');
    const pageSizeParam = number('pageSize');
    const limitParam = number('limit');
    const skipParam = number('skip');
    if (pageParam === 0) errors.push({ path: 'query.page', message: 'Pages start at 1.' });
    if (pageSizeParam === 0) errors.push({ path: 'query.pageSize', message: 'Must be at least 1.' });

    const paged = query.has('page') || query.has('pageSize');
    const size = paged ? (pageSizeParam ?? endpoint.defaultLimit) : (limitParam ?? endpoint.defaultLimit);
    const skip = paged ? ((pageParam ?? 1) - 1) * size : (skipParam ?? 0);
    const limit = size === 0 ? undefined : size; // `limit=0` returns every row, like dummyjson

    const sort: { field: string; desc: boolean }[] = [];
    const sortSpec = query.get('sort') ?? query.get('sortBy');
    if (sortSpec !== null && sortSpec !== '') {
      const descending = query.get('order')?.toLowerCase() === 'desc';
      for (const part of sortSpec.split(',')) {
        const desc = part.startsWith('-') ? true : query.has('sortBy') && !query.has('sort') ? descending : false;
        const name = part.replace(/^-/, '');
        if (name === 'id' || visibleNames.has(name)) sort.push({ field: name, desc });
        else errors.push({ path: 'query.sort', message: `Cannot sort by "${name}".` });
      }
    }

    const matching = filters(query, userId, errors);
    if (errors.length > 0) return invalid(errors);
    const result = store.list(collection.name, { ...matching, sort, skip, ...(limit === undefined ? {} : { limit }) });
    const rows = result.rows.map((row) => show(row, origin));
    if (endpoint.listShape === 'paged') {
      const pageSize = limit ?? Math.max(rows.length, 1);
      return jsonReply(200, { items: rows, total: result.total, page: Math.floor(skip / pageSize) + 1, pageSize });
    }
    return jsonReply(200, { [collection.name]: rows, total: result.total, skip, limit: rows.length });
  }

  return (ctx, params) => {
    try {
      const userId = ctx.user?.id;
      if (owner !== undefined && userId === undefined) return problemReply(401, { detail: 'Invalid or expired token' });
      /** The row of the path. One that belongs to someone else, or that `where` leaves out, does not exist for this caller. */
      const find = (): { row: Row } | { reply: Reply } => {
        const id = parseId(params.id);
        if (id === undefined && services.checkIds) return { reply: invalid([{ path: 'params.id', message: 'Must be the id of a record: a whole number, 1 or more.' }]) };
        const row = id === undefined ? undefined : store.first(collection.name, [{ field: 'id', value: id }, ...scope(userId)]);
        return row === undefined ? { reply: notFound(params.id) } : { row };
      };
      switch (endpoint.action) {
        case 'list':
          return (endpoint.listShape === 'cursor' ? cursorList : list)(ctx.query, userId, ctx.origin);
        case 'get': {
          if (single) return jsonReply(200, show(ownRow(userId) ?? unsaved(), ctx.origin));
          const found = find();
          return 'reply' in found ? found.reply : jsonReply(200, show(found.row, ctx.origin));
        }
        case 'create': {
          const body = readJson(ctx);
          if (!body.ok) return body.reply;
          const checked = check(body.value, 'create', userId);
          if (checked.issues.length > 0) return invalid(checked.issues);
          return written(endpoint.successStatus ?? 201, show(store.insert(collection.name, checked.values), ctx.origin));
        }
        case 'update': {
          if (single) {
            const sent = readJson(ctx);
            if (!sent.ok) return sent.reply;
            const saved = saveOwn(sent.value, userId);
            return Array.isArray(saved) ? invalid(saved) : written(endpoint.successStatus ?? 200, show(saved, ctx.origin));
          }
          const found = find();
          if ('reply' in found) return found.reply;
          const body = readJson(ctx);
          if (!body.ok) return body.reply;
          // Without a body only the fixed values change: there is nothing to replace the row with.
          const mode = endpoint.method === 'PUT' && endpoint.partial !== true && body.value !== undefined ? 'replace' : 'patch';
          const checked = check(body.value, mode, userId);
          if (checked.issues.length > 0) return invalid(checked.issues);
          const row = store.update(collection.name, found.row.id, checked.values);
          return row === undefined ? notFound(params.id) : written(endpoint.successStatus ?? 200, show(row, ctx.origin));
        }
        case 'updateAll': {
          const body = readJson(ctx);
          if (!body.ok) return body.reply;
          const checked = check(body.value, 'patch', userId);
          if (checked.issues.length > 0) return invalid(checked.issues);
          if (Object.keys(checked.values).every((name) => name === owner)) return invalid([{ path: 'body', message: 'Send at least one field to change.' }]);
          return written(endpoint.successStatus ?? 200, { updated: store.updateAll(collection.name, scope(userId), checked.values) });
        }
        case 'count':
          return jsonReply(200, { [endpoint.countName ?? 'count']: store.count(collection.name, scope(userId)) });
        case 'values':
          return jsonReply(200, store.values(collection.name, endpoint.field ?? '', scope(userId)));
        case 'delete': {
          const found = find();
          if ('reply' in found) return found.reply;
          store.remove(collection.name, found.row.id);
          const shown = show(found.row, ctx.origin);
          return written(endpoint.successStatus ?? 200, endpoint.deleteMarkers ? { ...shown, isDeleted: true, deletedOn: now().toISOString() } : shown);
        }
      }
    } catch (error) {
      if (error instanceof UniqueViolationError) {
        const path = error.field === undefined ? 'body' : `body.${error.field}`;
        return problemReply(409, { detail: error.message, errors: [{ path, message: 'Already exists.' }] });
      }
      throw error;
    }
  };
}
