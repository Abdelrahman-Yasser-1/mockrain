import type { RunnerHeader, RunnerRequest, RunnerSaveScenario } from '../api/admin-api.gen';
import type { HttpRequest, RequestEntry } from '../api/types';
import { responseLabel } from '../calls/calls';
import { curlOf, MATCHED_WHY, SENDABLE_HEADERS } from '../mocks/tryIt';
import { servedBy } from './traffic';

/** What the engine writes in place of a value it hides from the log. */
export const HIDDEN = '[REDACTED]';

/** A header list from a logged header object, in its order; repeated values are joined. */
export function headerList(headers: unknown): RunnerHeader[] {
  if (typeof headers !== 'object' || headers === null) return [];
  return Object.entries(headers).map(([name, value]) => ({
    name,
    value: Array.isArray(value) ? value.map(String).join(', ') : String(value),
  }));
}

/** A logged body as text: JSON pretty-printed, text as it is, `null` when there was none. */
export function prettyBody(value: unknown): string | null {
  if (value === undefined) return null;
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

/** True when the value holds something the engine hid from the log. */
export function holdsHidden(value: unknown): boolean {
  if (typeof value === 'string') return value.includes(HIDDEN);
  if (Array.isArray(value)) return value.some(holdsHidden);
  if (typeof value === 'object' && value !== null) return Object.values(value).some(holdsHidden);
  return false;
}

/** One line on why this response was sent, by who served it and how the response was chosen. */
export function matchedLine(entry: RequestEntry): string {
  const source = servedBy(entry);
  if (source === 'passthrough') return 'No route here matches, so the request went on to the real API.';
  if (source === 'captured') return 'A capture route took this request and keeps it.';
  if (source === 'none') return 'No route matches this method and path.';
  if (entry.matchedBy === undefined) return 'The backend sent this itself, before a route chose a response.';
  const why = `${responseLabel(entry)} was chosen because ${MATCHED_WHY[entry.matchedBy]}`;
  const asked = entry.matchedBy === 'header' ? headerList(entry.req.headers).find((header) => header.name.toLowerCase() === 'x-mockrain-scenario') : undefined;
  return asked === undefined ? `${why}.` : `${why} (${asked.name}: ${asked.value}).`;
}

const DELAY_FROM: Readonly<Record<string, string>> = { scenario: 'the response', endpoint: 'the setting of the route', default: 'the setting of the backend', preset: 'the network in Simulate' };
/** What the simulated network did to a call, in sentences. */
export function networkLines(note: RequestEntry['network']): string[] {
  if (note === undefined) return [];
  const speeds = [...(note.downloadKbps === undefined ? [] : [`download ${String(note.downloadKbps)} kbps`]), ...(note.uploadKbps === undefined ? [] : [`upload ${String(note.uploadKbps)} kbps`])];
  const by = note.delaySource === undefined ? '' : ` by ${DELAY_FROM[note.delaySource] ?? note.delaySource}`;
  return [
    ...(note.timedOut === true ? [`Held ${String(note.delayMs ?? 0)} ms, then the connection was closed.`] : note.delayMs === undefined ? [] : [`Held back ${String(note.delayMs)} ms${by}.`]),
    ...(speeds.length === 0 ? [] : [`Speed limit: ${speeds.join(', ')}.`]),
    ...(note.testMode === true ? ['Test mode was on: no delay and no speed limit.'] : []),
  ];
}

/** Headers the server sets for each connection, so a replay leaves them to the new request. */
const CONNECTION_HEADERS = new Set(['host', 'content-length', 'connection', 'keep-alive', 'transfer-encoding', 'accept-encoding', 'upgrade', 'te']);
const SENDABLE = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
type Sendable = (typeof SENDABLE)[number];
const isSendable = (method: string): method is Sendable => (SENDABLE as readonly string[]).includes(method);
/** Headers that every client sets for itself. Nobody misses them in a call that is sent again, so they are not named. */
const CLIENT_HEADERS = /^(user-agent|accept-language|cache-control|pragma|origin|referer|priority|dnt|upgrade-insecure-requests|sec-.*)$/;
const CAN_SET = new Set<string>(SENDABLE_HEADERS);
/** What the engine logs in place of a body it does not keep (`[211 bytes, not JSON]`, `[40 bytes captured by the inbox]`). */
const BODY_NOTE = /^\[\d+ bytes[^\]]*\]$/;

export type Replay =
  | {
      ok: true;
      request: HttpRequest;
      /** Headers whose value the log hides, so there is nothing to send. */
      hidden: string[];
      /** Headers that a call from this app cannot set. */
      unsent: string[];
      /** Every header that the log shows, for a cURL command and for Requests. */
      allHeaders: [string, string][];
    }
  | { ok: false; reason: string };

/**
 * The logged request, ready to send again to the backend. Headers the engine hid are left out (the log holds no
 * value to send), and so are the ones each connection sets and the ones that a call from this app cannot set. A body the log did not keep cannot be sent again.
 */
export function replayOf(entry: RequestEntry): Replay {
  const method = entry.method.toUpperCase();
  if (!isSendable(method)) return { ok: false, reason: 'Send again sends GET, POST, PUT, PATCH and DELETE requests.' };
  if (entry.req.truncated === true) return { ok: false, reason: 'The log kept only the start of this body, so it cannot be sent again.' };
  if (typeof entry.req.body === 'string' && BODY_NOTE.test(entry.req.body))
    return { ok: false, reason: 'The log did not keep this body, so it cannot be sent again.' };
  const allHeaders: [string, string][] = [];
  const hidden: string[] = [];
  for (const header of headerList(entry.req.headers)) {
    const name = header.name.toLowerCase();
    if (CONNECTION_HEADERS.has(name)) continue;
    if (header.value.includes(HIDDEN)) hidden.push(name);
    else allHeaders.push([header.name, header.value]);
  }
  const body = entry.req.body === undefined ? null : typeof entry.req.body === 'string' ? entry.req.body : JSON.stringify(entry.req.body);
  const canSet = ([name]: [string, string]) => CAN_SET.has(name.toLowerCase());
  const unsent = allHeaders.filter((header) => !canSet(header)).map(([name]) => name.toLowerCase()).filter((name) => !CLIENT_HEADERS.test(name));
  return { ok: true, request: { method, path: entry.url, headers: allHeaders.filter(canSet), body }, hidden, unsent, allHeaders };
}

/** The logged request as a cURL command, or null when it cannot be sent again. */
export function curlOfEntry(entry: RequestEntry, origin: string): string | null {
  const replay = replayOf(entry);
  return replay.ok ? curlOf({ request: replay.request, path: entry.url, leftOut: replay.unsent, allHeaders: replay.allHeaders }, origin) : null;
}

/** A replay's row: the first entry after `after` with the same method and URL. */
export function replayRow(entries: readonly RequestEntry[], after: number, method: string, url: string): RequestEntry | undefined {
  return entries.find((entry) => entry.id > after && entry.method === method && entry.url === url);
}

/**
 * Why this response cannot be saved as a response of the route, or `null` when it can. It must come from an endpoint of this backend
 * (not the upstream server, an inbox or no route) and have a whole JSON body or none.
 */
export function scenarioBlock(entry: RequestEntry): string | null {
  if (servedBy(entry) !== 'mock' || entry.matchedBy === undefined || entry.method.toUpperCase() === 'WS')
    return 'Only a response from a route of this backend can be saved.';
  if (entry.status < 100 || entry.status > 599) return 'The connection closed without a response, so there is nothing to save.';
  if (entry.res.truncated === true) return 'The log kept only the start of this body, so it cannot be saved.';
  if (typeof entry.res.body === 'string' && BODY_NOTE.test(entry.res.body)) return 'This body is not JSON, and a saved response sends JSON.';
  return null;
}

/** The request `POST /runner/save-scenario` takes to save this response on the route that sent it. */
export function scenarioRequest(entry: RequestEntry, name: string, replace: boolean): RunnerSaveScenario {
  const headers = headerList(entry.res.headers).filter((header) => !header.value.includes(HIDDEN));
  return {
    method: entry.method.toUpperCase(),
    url: entry.url,
    name,
    response: { status: entry.status, headers, encoding: 'utf8', body: entry.res.body === undefined ? '' : JSON.stringify(entry.res.body) },
    ...(replace ? { replace: true } : {}),
  };
}

/** A name to offer for the saved response: the one it came from, else the status. */
export const suggestedScenario = (entry: RequestEntry): string =>
  entry.scenario !== undefined && entry.matchedBy !== 'normal' ? `${entry.scenario} copy` : `Status ${String(entry.status)}`;

/**
 * The logged request as a request of Requests: the backend's own `{{baseUrl}}` in front of the path, the headers
 * that are not hidden and the body as JSON or text.
 */
export function runnerRequestOf(entry: RequestEntry): RunnerRequest | null {
  const replay = replayOf(entry);
  if (!replay.ok) return null;
  const { method, path, body } = replay.request;
  const request: RunnerRequest = { method, url: `{{baseUrl}}${path}`, headers: replay.allHeaders.map(([name, value]) => ({ name, value })) };
  if (body === null || body === undefined) return request;
  return { ...request, body: typeof entry.req.body === 'string' ? { kind: 'text', text: body } : { kind: 'json', text: JSON.stringify(entry.req.body, null, 2) } };
}
