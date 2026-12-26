import type { EndpointDef, HttpMethodName, HttpRequest, MatchedBy, RequestEntry, Scenario } from '../api/types';
import type { KeyValueRow } from '../components/KeyValueTable';
import { itemOf, itemProblem, uniqueName } from './responses';
import { quote } from './routes';

/**
 * The headers the engine sends for a call from a route (`PUBLIC_HEADERS` in engine/src/try-it.ts).
 * Any other header is left out of the request, so the screen names it.
 */
export const SENDABLE_HEADERS = ['accept', 'authorization', 'content-type', 'x-mockrain-scenario', 'x-mockrain-draft'] as const;

/** The request as built for sending: what the engine gets, what it leaves out, and every header for cURL. */
export interface BuiltRequest {
  request: HttpRequest;
  /** The path without its query, as the engine's request log keeps it. */
  path: string;
  /** Header names Send cannot send. */
  leftOut: string[];
  /** Every header the request has, the left-out ones too, for Copy as cURL. */
  allHeaders: [string, string][];
}

export const takesBody = (method: HttpMethodName): boolean => method === 'POST' || method === 'PUT' || method === 'PATCH';

/** Where the engine mounts a route: its base path, then the route path (engine/src/router.ts `mountPath`). */
export function mountPath(basePath: string | undefined, path: string): string {
  const joined = `${basePath ?? ''}${path === '/' ? '' : path}`;
  return joined === '' ? '/' : joined;
}

/** The query string of the enabled rows that have a name, without the `?`. */
export function queryString(rows: readonly KeyValueRow[]): string {
  const params = new URLSearchParams();
  for (const item of rows) if (item.enabled && item.key.trim() !== '') params.append(item.key.trim(), item.value);
  return params.toString();
}

/**
 * A cURL command for the request as built, with every header (cURL can send the ones Send leaves out). `--data-raw`,
 * because `--data` reads a file when the body starts with `@`, and the body can come from anyone who calls the backend.
 */
export function curlOf(built: BuiltRequest, origin: string): string {
  const parts = ['curl'];
  if (built.request.method !== 'GET') parts.push('-X', built.request.method);
  parts.push(quote(`${origin.replace(/\/+$/, '')}${built.request.path}`));
  for (const [name, value] of built.allHeaders) parts.push('-H', quote(`${name}: ${value}`));
  if (built.request.body !== null && built.request.body !== undefined) parts.push('--data-raw', quote(built.request.body));
  return parts.join(' ');
}

const pathOf = (url: string): string => url.split('?')[0] ?? url;
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether a logged request reached this route: the same method and a path the route's pattern matches. A capture route takes every method. */
export function forRoute(endpoint: EndpointDef, basePath: string | undefined): (entry: RequestEntry) => boolean {
  const pattern = mountPath(basePath, endpoint.path)
    .split(/(:[A-Za-z0-9_]+)/)
    .map((part) => (part.startsWith(':') ? '[^/]+' : escape(part)))
    .join('');
  const regex = new RegExp(`^${pattern}/?$`);
  return (entry) => (endpoint.method === 'ANY' || entry.method.toUpperCase() === endpoint.method) && regex.test(pathOf(entry.url));
}

/** The log entry of a call: the first one after `after` with its method and path, because the engine logs a call when it ends. `own` are the entries of other calls. */
export function sentEntry(entries: readonly RequestEntry[], after: number, method: string, path: string, own: readonly number[] = []): RequestEntry | undefined {
  return entries
    .filter((entry) => entry.id > after && !own.includes(entry.id) && entry.method.toUpperCase() === method && pathOf(entry.url) === path)
    .reduce<RequestEntry | undefined>((first, entry) => (first === undefined || entry.id < first.id ? entry : first), undefined);
}

/** A response body to read: JSON pretty-printed, anything else as it came. */
export function prettyText(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** Whether a body of this type is text. The engine passes a body on as text, so another one is damaged on its way. */
export const isTextType = (type: string | null): boolean =>
  type === null || type === '' || /^text\/|json|xml|javascript|ecmascript|yaml|graphql|csv|x-www-form-urlencoded/i.test(type);

/** The size of a body in bytes, as UTF-8. */
export const byteSize = (text: string): number => new TextEncoder().encode(text).length;

/** Why a response was sent, after "… was sent, because". */
export const MATCHED_WHY: Record<MatchedBy, string> = {
  header: 'the request asked for it by name',
  then: 'the response before it handed over to it',
  forced: 'it is the active response',
  when: 'the request met its conditions',
  rotation: 'the route sends its own responses in turn or at random',
  normal: 'no other response applied',
};

/** What the engine logs in place of a value it hides. */
const HIDDEN = '[REDACTED]';
/** Headers a scenario does not keep: the server sets them, or they describe it or a session (engine/src/runner/save-scenario.ts). */
const NOT_KEPT = /^(content-type|content-length|content-encoding|transfer-encoding|connection|keep-alive|date|server|etag|last-modified|vary|age|via|alt-svc|set-cookie|strict-transport-security|x-powered-by|access-control-.*|x-mockrain-.*|upgrade|te|trailer)$/i;

/** The response headers worth keeping, from the log (hidden values left out). */
export function keptHeaders(entry: RequestEntry | undefined): Record<string, string> {
  const headers = entry?.res.headers ?? {};
  return Object.fromEntries(Object.entries(headers).filter(([name, value]) => !NOT_KEPT.test(name) && !value.includes(HIDDEN)));
}

/** A name to offer for the saved scenario: a copy of the scenario that responded, else the status. */
export function suggestedName(status: number, entry: RequestEntry | undefined, names: readonly string[]): string {
  const from = entry?.scenario !== undefined && entry.matchedBy !== 'normal' ? `${entry.scenario}Copy` : `status${String(status)}`;
  return uniqueName(from, names);
}

/**
 * The response as a scenario named `name`: its status, its JSON body and the headers worth keeping. A body that is not
 * JSON cannot be saved, since a scenario sends JSON. `names` are the route's scenario names now.
 */
export function scenarioFromResponse(
  response: { status: number; body: string },
  entry: RequestEntry | undefined,
  name: string,
  names: readonly string[],
): { scenario: Scenario } | { error: string } {
  const trimmed = name.trim();
  if (names.includes(trimmed)) return { error: `This route already has a response named "${trimmed}".` };
  const scenario: Scenario = { status: response.status };
  if (response.body.trim() !== '') {
    try {
      scenario.body = JSON.parse(response.body) as unknown;
    } catch {
      return { error: 'This response body is not JSON, and a response of a route sends JSON.' };
    }
  }
  const headers = keptHeaders(entry);
  if (Object.keys(headers).length > 0) scenario.headers = headers;
  const problem = itemProblem(itemOf('try', trimmed, scenario), [...names, trimmed]);
  if (problem !== null) return { error: `${problem.charAt(0).toUpperCase()}${problem.slice(1)}.` };
  return { scenario };
}

/** The route with the response added after its others, for `PUT /endpoints/:id`. */
export function withScenario(endpoint: EndpointDef, name: string, scenario: Scenario): EndpointDef {
  return { ...endpoint, scenarios: { ...(endpoint.scenarios ?? {}), [name.trim()]: scenario } };
}
