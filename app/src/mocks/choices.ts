import type { EndpointDef, RequestEntry, Rotation, Scenario } from '../api/types';
import { same } from '../hooks/draftMerge';
import { normalStatus, uniqueName } from './responses';
import { BUILT_IN_RESPONSES } from './routes';

/** The choice that names no response: the route itself decides. No saved response can have these names. */
export const NORMAL = '\u0000normal';
/** The route goes through its own responses, in turn or at random. */
export const ROTATING = '\u0000rotating';
/** The built-in responses that every route offers in one click. Another one shows while it is the active one. */
const OFFERED: readonly string[] = ['notFound', 'rateLimited', 'serverError'];

/** How a route chooses while no response is chosen, in words that say what happens (M20). */
export const CHOICES: readonly { id: Rotation; name: string; about: string }[] = [
  { id: 'matching', name: 'Matching', about: 'Matching: the first response whose conditions fit, else Normal' },
  { id: 'sequential', name: 'In turn', about: 'In turn: one after the other, then the first again' },
  { id: 'random', name: 'Random', about: 'Random: any one of them each time' },
];

export const FAIL_ONCE = 'failOnce';
const FAIL_ONCE_RESPONSE: Scenario = { status: 500, then: { after: 1 } };

/** A name without what differs between `server-error`, `Server error` and `serverError`. */
const plain = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const LABELS: ReadonlyMap<string, string> = new Map([
  ...Object.entries(BUILT_IN_RESPONSES).map(([name, { label }]) => [plain(name), label] as const),
  [plain(FAIL_ONCE), 'Fail once'],
]);

/** The name of a response as the person reads it. One that a route calls `server-error` reads as the built-in one does. */
export const labelOf = (name: string): string => (name === NORMAL ? 'Normal' : (LABELS.get(plain(name)) ?? name));

export interface Choice {
  key: string;
  label: string;
  status: number | null;
  /** Saved in the route, so it can be changed and deleted. */
  own: boolean;
}

const rotates = (endpoint: EndpointDef): boolean => (endpoint.rotation ?? 'matching') !== 'matching' && Object.keys(endpoint.scenarios ?? {}).length > 0;

/** The status a saved response sends. One with only a delay keeps the status of Normal. */
const statusOf = (scenario: Scenario, endpoint: EndpointDef): number | null => scenario.status ?? (scenario.body === undefined && scenario.file === undefined ? normalStatus(endpoint) : 200);

/**
 * The buttons of Active response, in their order: Normal, the route's own, then the built-in ones. A built-in one stays
 * away while the route has its own response with that name, such as `server-error`, unless it is the active one.
 */
export function choicesOf(endpoint: EndpointDef, picked: string | undefined): Choice[] {
  const own = endpoint.scenarios ?? {};
  const taken = new Set(Object.keys(own).filter((name) => !OFFERED.includes(name)).map(plain));
  const offered = OFFERED.filter((name) => name === picked || Object.hasOwn(own, name) || !taken.has(plain(name)));
  const choice = (key: string): Choice => {
    const scenario = Object.hasOwn(own, key) ? own[key] : undefined;
    // Beside the built-in one of that name, the route's own has the name that is in its file.
    const label = scenario !== undefined && !OFFERED.includes(key) && offered.some((name) => labelOf(name) === labelOf(key)) ? key : labelOf(key);
    return { key, label, status: scenario === undefined ? (BUILT_IN_RESPONSES[key]?.status ?? null) : statusOf(scenario, endpoint), own: scenario !== undefined };
  };
  const rotating = rotates(endpoint) ? [{ key: ROTATING, label: endpoint.rotation === 'random' ? 'Random' : 'In turn', status: null, own: false }] : [];
  const other = picked !== undefined && !Object.hasOwn(own, picked) && !OFFERED.includes(picked) && Object.hasOwn(BUILT_IN_RESPONSES, picked) ? [picked] : [];
  return [{ key: NORMAL, label: 'Normal', status: normalStatus(endpoint), own: false }, ...rotating, ...[...Object.keys(own).filter((name) => !OFFERED.includes(name)), ...offered, ...other].map(choice)];
}

/** What the next request gets. `spent` is the chosen response that has handed over to it. */
export type Now = Readonly<{ key: string; spent?: string }>;

/**
 * What the next request of the app gets. `entries` are the requests to the route since the response was chosen. After a
 * response with "after this" handed over, the engine still names it as the chosen one, so the log says where it is.
 */
export function nowGets(endpoint: EndpointDef, picked: string | undefined, entries: readonly RequestEntry[]): Now {
  const own = endpoint.scenarios ?? {};
  const there = (name: string) => Object.hasOwn(own, name) || Object.hasOwn(BUILT_IN_RESPONSES, name);
  if (picked === undefined || !there(picked)) return { key: rotates(endpoint) ? ROTATING : NORMAL };
  const then = Object.hasOwn(own, picked) ? own[picked]?.then : undefined;
  if (then === undefined) return { key: picked };
  const counted = entries.filter((entry) => entry.matchedBy !== undefined && entry.matchedBy !== 'header');
  const last = counted.at(-1);
  if (last?.matchedBy === 'then') return { key: last.scenario ?? NORMAL, spent: picked };
  const other = counted.findLastIndex((entry) => entry.matchedBy !== 'forced' || entry.scenario !== picked);
  if (then.after === undefined || counted.length - 1 - other < then.after) return { key: picked };
  return { key: then.scenario ?? NORMAL, spent: picked };
}

/** What the app gets, as a sentence. Null when it is simply Normal, because the marked button says it. */
export function sentenceOf(endpoint: EndpointDef, now: Now): string | null {
  const own = Object.entries(endpoint.scenarios ?? {});
  const names = own.map(([name]) => labelOf(name)).join(', ');
  if (now.spent !== undefined) return `${labelOf(now.spent)} was sent. Your app gets ${labelOf(now.key)}${now.key === NORMAL ? ' again' : ' now'}.`;
  if (now.key === ROTATING) return endpoint.rotation === 'random' ? `Each request gets one of these at random: ${names}.` : `Each request gets the next response: ${names}, then the first again.`;
  if (now.key === NORMAL) {
    const matching = own.filter(([, scenario]) => (scenario.when ?? []).length > 0).map(([name]) => labelOf(name));
    return matching.length === 0 ? null : `Your app gets Normal, or the first response whose conditions match: ${matching.join(', ')}.`;
  }
  const then = own.find(([name]) => name === now.key)?.[1].then;
  const next = labelOf(then?.scenario ?? NORMAL);
  if (then?.after !== undefined) return `Your app gets ${labelOf(now.key)} for the next ${then.after === 1 ? 'request' : `${String(then.after)} requests`}, then ${next}.`;
  if (then !== undefined) return `Your app gets ${labelOf(now.key)} until a request meets its last conditions, then ${next}.`;
  return `Your app gets ${labelOf(now.key)} for every request.`;
}

/** The route with a response that fails one request and then goes back to Normal. The same one is used again. */
export function withFailOnce(endpoint: EndpointDef): { endpoint: EndpointDef; name: string; added: boolean } {
  const own = endpoint.scenarios ?? {};
  if (Object.hasOwn(own, FAIL_ONCE) && same(own[FAIL_ONCE], FAIL_ONCE_RESPONSE)) return { endpoint, name: FAIL_ONCE, added: false };
  const name = uniqueName(FAIL_ONCE, Object.keys(own));
  return { endpoint: { ...endpoint, scenarios: { ...own, [name]: FAIL_ONCE_RESPONSE } }, name, added: true };
}

/** The route without that response, when nobody changed it since. */
export function withoutFailOnce(endpoint: EndpointDef, name: string): EndpointDef {
  const { [name]: found, ...rest } = endpoint.scenarios ?? {};
  if (!same(found, FAIL_ONCE_RESPONSE)) return endpoint;
  if (Object.keys(rest).length > 0) return { ...endpoint, scenarios: rest };
  return Object.fromEntries(Object.entries(endpoint).filter(([key]) => key !== 'scenarios')) as unknown as EndpointDef;
}
