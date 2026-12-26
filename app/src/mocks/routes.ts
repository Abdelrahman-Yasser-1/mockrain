import type { Definition, EndpointDef, EndpointStat } from '../api/types';

/** The kinds as the Mocks list names them. */
export const KIND_LABELS: Record<EndpointDef['type'], string> = {
  crud: 'Collection',
  static: 'Fixed response',
  auth: 'Sign-in',
  users: 'Users',
  upload: 'File upload',
  download: 'File download',
  handler: 'Custom code',
  graphql: 'GraphQL',
  websocket: 'WebSocket',
  sse: 'Server events',
  inbox: 'Capture',
};

/** The method as the narrow places draw it. */
export const drawnMethod = (method: string): string => (method === 'DELETE' ? 'DEL' : method);
/** The name of a route where its method is drawn short: it starts with the drawn words, so a person can say them. */
export const drawnName = ({ method, path }: Pick<EndpointDef, 'method' | 'path'>): string =>
  `${drawnMethod(method)} ${path}${drawnMethod(method) === method ? '' : ` (${method})`}`;

/** The full address of an endpoint: the backend's origin, its base path, then the endpoint path. */
export function endpointUrl(origin: string, definition: Readonly<Record<string, unknown>>, path: string): string {
  const basePath = typeof definition.basePath === 'string' ? definition.basePath : '';
  const joined = `${basePath}${path === '/' ? '' : path}`;
  return `${origin.replace(/\/+$/, '')}${joined === '' ? '/' : joined}`;
}

/** A shell word in single quotes, for a cURL command. */
export const quote = (text: string): string => `'${text.replaceAll("'", `'\\''`)}'`;

/** A cURL command for an endpoint: its method, address, the sign-in header it needs and its example body. */
export function curlFor(endpoint: EndpointDef, url: string): string {
  const parts = ['curl'];
  if (endpoint.method !== 'GET') parts.push('-X', endpoint.method);
  parts.push(quote(url));
  if (endpoint.auth === 'bearer') parts.push('-H', quote('Authorization: Bearer <token>'));
  for (const header of endpoint.type === 'static' ? (endpoint.request?.headers ?? []) : []) {
    if (header.required === true && header.name.toLowerCase() !== 'authorization')
      parts.push('-H', quote(`${header.name}: ${header.example ?? ''}`));
  }
  const example = endpoint.type === 'static' ? endpoint.request?.example : undefined;
  if (example !== undefined) parts.push('-H', quote('Content-Type: application/json'), '--data', quote(JSON.stringify(example)));
  return parts.join(' ');
}

const OPENAPI_FORMATS = new Set(['openapi-3.0', 'openapi-3.1', 'swagger-2.0']);

/** The file name of the newest OpenAPI or Swagger file imported into the backend, if any. */
export function linkedSpec(definition: Pick<Definition, 'imports'>): string | null {
  const found = (definition.imports ?? []).filter((item) => OPENAPI_FORMATS.has(item.format)).at(-1);
  if (found === undefined) return null;
  const name = found.source.split(/[/\\]/).filter((part) => part !== '').at(-1);
  return name ?? found.source;
}

/** The hit count and last status of an endpoint, from the engine's stats. */
export function statFor(stats: readonly EndpointStat[] | undefined, id: string): { hits: number; last: number | null } {
  const found = stats?.find((entry) => entry.id === id);
  return { hits: found?.count ?? 0, last: found === undefined || found.count === 0 ? null : (found.lastStatus ?? null) };
}

/** The status family a status belongs to, for its colour: ok, warn (4xx) or bad (5xx and a dropped connection). */
export function statusTone(status: number): 'ok' | 'warn' | 'bad' {
  if (status === 0 || status >= 500) return 'bad';
  if (status >= 400) return 'warn';
  return 'ok';
}

const STATUS_TEXT: Readonly<Record<number, string>> = {
  200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 206: 'Partial Content',
  301: 'Moved Permanently', 302: 'Found', 303: 'See Other', 304: 'Not Modified', 307: 'Temporary Redirect', 308: 'Permanent Redirect',
  400: 'Bad Request', 401: 'Unauthorized', 402: 'Payment Required', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed',
  406: 'Not Acceptable', 408: 'Request Timeout', 409: 'Conflict', 410: 'Gone', 412: 'Precondition Failed', 413: 'Content Too Large',
  415: 'Unsupported Media Type', 418: "I'm a teapot", 422: 'Unprocessable Content', 423: 'Locked', 429: 'Too Many Requests',
  500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout',
};
/** The name of a status, or nothing for one without a common name. */
export const statusText = (status: number): string => STATUS_TEXT[status] ?? '';

/** The engine's built-in responses, which every route has (`shared/scenarios.ts`), with the names the app shows. */
export const BUILT_IN_RESPONSES: Readonly<Record<string, { label: string; status?: number }>> = {
  notFound: { label: 'Not found', status: 404 },
  unauthorized: { label: 'Unauthorized', status: 401 },
  forbidden: { label: 'Forbidden', status: 403 },
  rateLimited: { label: 'Rate limited', status: 429 },
  serverError: { label: 'Server error', status: 500 },
  unavailable: { label: 'Unavailable', status: 503 },
  slow: { label: 'Slow' },
};
