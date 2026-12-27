import type { RunnerRequest } from '../api/admin-api.gen';
import type { EndpointDef, HttpMethodName, HttpRequest } from '../api/types';
import type { KeyValueRow } from '../components/KeyValueTable';
import { mergeDraft } from '../hooks/draftMerge';
import { exampleText, headerRows, paramRows, parseExample, pathParams, schemaRows } from './request';
import { mountPath, queryString, SENDABLE_HEADERS, takesBody, type BuiltRequest } from './tryIt';

/** The app user a call is sent as, with the token the engine made for it. In memory only, like the call. */
export type ActAs = Readonly<{ userId: string; username: string; token: string; at: number }>;

/** What Send sends from a route (T17.W3b): only for this call, never saved in the route. */
export interface Call {
  method: HttpMethodName;
  /** The path with the backend's base path. A name such as `:id` gets its value from `params`. */
  path: string;
  params: Readonly<Record<string, string>>;
  query: readonly KeyValueRow[];
  headers: readonly KeyValueRow[];
  body: string;
  actAs: ActAs | null;
}
/** The edits of a call. `base` is what they started from, so what was saved in the route since still reaches the call. */
export type CallKept = Readonly<{ base: Call; edited: Call }>;

const SENDABLE = new Set<string>(SENDABLE_HEADERS);
// The ids are the same each time, because a call is compared with the one that its edits started from.
const row = (id: string, key: string, value: string, enabled: boolean, description: string): KeyValueRow => ({ id, enabled, key, value, description });
const typeText = (type: string, required: boolean) => (required ? `${type}, required` : type);
const isJson = (type: string) => /json/i.test(type);

/** What Send uploads until the person writes something else. The engine takes any body as the file, with its type and name. */
const SAMPLE_FILE = { name: 'example.txt', type: 'text/plain', text: 'This is a sample file.' };

/** The call as the route describes it: its path, the examples of its params and headers, and its example body. */
export function defaultCall(endpoint: EndpointDef, basePath: string | undefined, builtinExample: unknown): Call {
  const query = schemaRows(endpoint.type === 'static' ? endpoint.request?.query : undefined).map((field) =>
    row(`query:${field.name}`, field.name, field.example ?? '', field.required || field.example !== undefined, typeText(field.type, field.required)),
  );
  const uploads = endpoint.type === 'upload';
  if (uploads) query.push(row('query:name', 'name', SAMPLE_FILE.name, true, 'The name of the file'));
  const headers = headerRows(endpoint)
    .filter((header) => !(endpoint.auth === 'bearer' && header.name.toLowerCase() === 'authorization'))
    .map((header, index) => row(`header:${String(index)}`, header.name, header.example, header.required || header.example !== '', header.required ? 'Required' : ''));
  // A capture route takes every method, and a webhook is usually a POST.
  const method = endpoint.method === 'ANY' ? 'POST' : endpoint.method;
  const sendsBody = takesBody(method);
  if (sendsBody && !headers.some((header) => header.key.toLowerCase() === 'content-type')) headers.push(row('header:type', 'Content-Type', uploads ? SAMPLE_FILE.type : 'application/json', true, uploads ? 'The type of the file' : ''));
  const example = exampleText(endpoint);
  return {
    method,
    path: mountPath(basePath, endpoint.path),
    params: Object.fromEntries(paramRows(endpoint).map((param) => [param.name, param.example ?? ''])),
    query,
    headers,
    body: !sendsBody ? '' : uploads ? SAMPLE_FILE.text : example !== '' || builtinExample === null || builtinExample === undefined ? example : JSON.stringify(builtinExample, null, 2),
    actAs: null,
  };
}

/** The call with the edits of a person over what the route says now. */
export const callOf = (kept: CallKept | null, now: Call): Call => (kept === null ? now : mergeDraft(kept.base, kept.edited, now));
export const editCall = (kept: CallKept | null, now: Call, patch: Partial<Call>): CallKept => ({ base: now, edited: { ...callOf(kept, now), ...patch } });

/** The names in the path that take a value, in order. */
export const paramNames = (call: Pick<Call, 'path'>): string[] => pathParams(call.path);
const valueOf = (call: Call, name: string): string => (call.params[name] ?? '').trim();
const missing = (call: Call): string[] => paramNames(call).filter((name) => valueOf(call, name) === '');

function filledPath(call: Call): string {
  const path = call.path.trim() === '' ? '/' : call.path.trim();
  return path.replace(/:([A-Za-z0-9_]+)/g, (written, name: string) => (valueOf(call, name) === '' ? written : encodeURIComponent(valueOf(call, name))));
}

/** The request to send. The token of Act as wins over an Authorization typed by hand, and a GET sends no body. */
export function buildCall(call: Call): BuiltRequest {
  const path = filledPath(call);
  const search = queryString(call.query);
  const body = call.method === 'GET' || call.body.trim() === '' ? null : call.body;
  const all: [string, string][] = [];
  for (const header of call.headers) {
    const name = header.key.trim();
    if (!header.enabled || name === '' || (call.actAs !== null && name.toLowerCase() === 'authorization')) continue;
    all.push([name, header.value]);
  }
  if (call.actAs !== null) all.push(['Authorization', `Bearer ${call.actAs.token}`]);
  if (body !== null && !all.some(([name]) => name.toLowerCase() === 'content-type')) all.push(['Content-Type', 'application/json']);
  const goes = ([name]: [string, string]) => SENDABLE.has(name.toLowerCase());
  return {
    request: { method: call.method, path: search === '' ? path : `${path}?${search}`, headers: all.filter(goes), body } satisfies HttpRequest,
    path,
    leftOut: all.filter((header) => !goes(header)).map(([name]) => name),
    allHeaders: all,
  };
}

/** The whole address that Send calls. */
export const addressOf = (call: Call, origin: string): string => `${origin.replace(/\/+$/, '')}${buildCall(call).request.path}`;

/**
 * The headers that hold a secret when a person types them: the ones that the engine leaves out of a saved request
 * (`SENSITIVE_HEADER` in `runner/files.ts`), but for Idempotency-Key, which is none.
 */
const SECRET = /^(authorization|proxy-authorization|cookie|set-cookie)$|token|secret|(?<!^idempotency-)key|password/i;

/**
 * The call as a request of Requests (T17.W9). Requests keeps its open tabs on this computer, and Routes writes nothing
 * of a call down. So a secret in a header stays here and is named in `left`, and Act as goes along as the name of the user.
 */
export function runnerCall(call: Call): { request: RunnerRequest; left: string[] } {
  const { request, allHeaders } = buildCall({ ...call, actAs: null });
  const secret = ([name]: [string, string]) => SECRET.test(name);
  const typed = allHeaders.filter((header) => !secret(header)).map(([name, value]) => ({ name, value }));
  const headers = call.actAs === null ? typed : [...typed, { name: 'Authorization', value: `Bearer {{$appUser:${call.actAs.username}}}` }];
  const type = allHeaders.find(([name]) => name.toLowerCase() === 'content-type')?.[1] ?? '';
  return {
    request: {
      method: request.method,
      url: `{{baseUrl}}${request.path}`,
      headers,
      ...(typeof request.body === 'string' ? { body: { kind: isJson(type) ? 'json' : 'text', text: request.body } } : {}),
    },
    left: allHeaders.filter(secret).map(([name]) => name).filter((name) => call.actAs === null || name.toLowerCase() !== 'authorization'),
  };
}

/** The names as a person reads them: "a, b and c". */
export const listed = (items: readonly string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`);

/** What is wrong with the call, before it is sent. It can be sent all the same: a mock has to see wrong calls too. */
export function noticeOf(call: Call): string | null {
  const { request } = buildCall(call);
  const type = request.headers?.find(([name]) => name.toLowerCase() === 'content-type')?.[1] ?? '';
  const parsed = typeof request.body === 'string' && isJson(type) ? parseExample(request.body) : undefined;
  if (parsed !== undefined && 'error' in parsed) return 'The body is not valid JSON. Send still sends it as it is.';
  const names = missing(call);
  if (names.length === 0) return null;
  const one = names.length === 1;
  return `${listed(names)} ${one ? 'has' : 'have'} no value, so the address holds ${listed(names.map((name) => `:${name}`))}. Fill ${one ? 'it' : 'them'} in under Params.`;
}
