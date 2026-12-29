import type { EndpointDef, EndpointStat } from '../api/types';
import { delayText, normalStatus } from './responses';
import { labelOf } from './choices';
import { BUILT_IN_RESPONSES, statFor, statusTone } from './routes';

/** The width of the tree in pixels: the design's, and how far it goes (T17.W3a). */
export const TREE_WIDTH = { usual: 350, min: 170, max: 430 } as const;

export type RouteFolder = Readonly<{ id: string; name: string; routes: readonly EndpointDef[] }>;

/** For a route whose path names nothing: `/`, `*`, or only params. It is the last folder. */
const OTHER = 'Other';
const isName = (part: string) => /[\p{L}\p{N}]/u.test(part) && !/^[:*{]/.test(part);
/** Names that people write in one way only. */
const WRITTEN: ReadonlyMap<string, string> = new Map([['graphql', 'GraphQL'], ['api', 'API'], ['oauth', 'OAuth']]);
/** "products" reads as a title. A name that already has a capital letter, such as iOS, is left as it is. */
const titled = (name: string) => WRITTEN.get(name) ?? (name === name.toLowerCase() ? name.charAt(0).toUpperCase() + name.slice(1) : name);
/** A part of a path in words: "app-config" is "app config". */
const worded = (part: string) => part.replace(/[-_]+/g, ' ').trim();

/** The folder a route is in (T17.W3a): its first tag, else the first part of its path that is not a param. */
export function folderOf(endpoint: Pick<EndpointDef, 'tags' | 'path'>): { id: string; name: string } {
  const tag = endpoint.tags?.[0]?.trim() ?? '';
  const name = titled(tag !== '' ? tag : worded(endpoint.path.split('/').find(isName) ?? OTHER));
  return { id: name.toLowerCase(), name };
}

/** The folders, in the order the backend's file first needs them, with their routes in the file's order. */
export function foldersOf(endpoints: readonly EndpointDef[]): RouteFolder[] {
  const found = new Map<string, { id: string; name: string; routes: EndpointDef[] }>();
  for (const endpoint of endpoints) {
    const { id, name } = folderOf(endpoint);
    const folder = found.get(id) ?? { id, name, routes: [] };
    folder.routes.push(endpoint);
    found.set(id, folder);
  }
  const other = found.get(OTHER.toLowerCase());
  return [...[...found.values()].filter((folder) => folder !== other), ...(other === undefined ? [] : [other])];
}

/** The kinds of last status the filter offers (T17.S3b). */
export type StatusFilter = 'all' | '2xx' | '3xx' | '4xx' | '5xx' | 'none';
export type RouteFilter = Readonly<{ words: string; method: string; status: StatusFilter; pinned: boolean }>;
export const NO_FILTER: RouteFilter = { words: '', method: 'all', status: 'all', pinned: false };

/** Whether a route passes the filter: every word is in its method, path or summary, and the other choices fit too. */
export function matches(endpoint: EndpointDef, filter: RouteFilter, about: Readonly<{ last: number | null; pinned: boolean }>): boolean {
  if (filter.method !== 'all' && endpoint.method !== filter.method) return false;
  if (filter.pinned && !about.pinned) return false;
  if (filter.status === 'none' ? about.last !== null : filter.status !== 'all' && (about.last === null || Math.floor(about.last / 100) !== Number(filter.status[0]))) return false;
  const text = `${endpoint.method} ${endpoint.path} ${endpoint.summary ?? ''}`.toLowerCase();
  return filter.words.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

/** A path in two parts, so that a row without room for all of it cuts the first and keeps the end, which differs most. */
export function splitPath(path: string): readonly [string, string] {
  const at = path.lastIndexOf('/');
  return at <= 0 ? ['', path] : [path.slice(0, at), path.slice(at)];
}

export type RouteFacts = Readonly<{
  hits: number;
  last: number | null;
  /** The response the route always sends, when it is not Normal. A response without a status of its own has none. */
  pin: Readonly<{ label: string; status: number | null; tone: 'ok' | 'warn' | 'bad' }> | null;
  /** The status of the response the app gets now. */
  status: number | null;
  delay: string | null;
}>;
/** What a row says about its route: its calls, and what the app gets from it now and after how long. */
export function factsOf(endpoint: EndpointDef, active: Readonly<Record<string, string>> | undefined, stats: readonly EndpointStat[] | undefined): RouteFacts {
  const calls = statFor(stats, endpoint.id);
  const routeDelay = delayText(endpoint.latency);
  const name = active?.[endpoint.id];
  if (name === undefined) return { ...calls, pin: null, status: normalStatus(endpoint), delay: routeDelay };
  const own = endpoint.scenarios?.[name];
  const builtIn = own === undefined && Object.hasOwn(BUILT_IN_RESPONSES, name) ? BUILT_IN_RESPONSES[name] : undefined;
  const status = builtIn?.status ?? own?.status ?? null;
  return {
    ...calls,
    pin: { label: labelOf(name), status, tone: statusTone(status ?? 200) },
    status,
    delay: own?.delayMs === undefined ? routeDelay : `${String(own.delayMs)} ms`,
  };
}

export const hitsWord = (count: number): string => `${count.toLocaleString()} ${count === 1 ? 'hit' : 'hits'}`;
/** The calls, the pinned response and the delay in words: for the row's name, its hover text and the route's heading. */
export function factsText({ hits, last, pin, delay }: RouteFacts, blocked = false): string[] {
  return [
    hitsWord(hits),
    ...(last === null ? [] : [`last status ${String(last)}`]),
    ...(pin === null ? [] : [`pinned ${pin.label}${pin.status === null ? '' : ` ${String(pin.status)}`}`]),
    ...(delay === null ? [] : [`delay ${delay}`]),
    ...(blocked ? ['blocked until trusted'] : []),
  ];
}
