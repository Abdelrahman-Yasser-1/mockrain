import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { Definition, EndpointDef, RequestEntry } from '../api/types';
import { BUILT_IN_RESPONSES } from '../mocks/routes';
import { forRoute } from '../mocks/tryIt';
import { servedBy, SOURCE_NAMES } from '../traffic/traffic';

/** Where a call was sent from: a place of this app, the share link, or the person's own app. */
export type SentFrom = RunnerHistoryRow['source'] | 'app' | 'shared';
export const SENT_FROM: Readonly<Record<SentFrom, string>> = {
  app: 'Your app',
  request: 'Requests',
  route: 'Route',
  draft: 'Draft test',
  shared: 'Share link',
  other: 'Other',
};
/** The log does not say who sent a call. `send` is its row in the history, for a call that was sent from here. */
export const sentFrom = (entry: RequestEntry, send: RunnerHistoryRow | undefined): SentFrom =>
  send?.source ?? (entry.source === 'shared' ? 'shared' : 'app');

const LONGEST = 60;
/** The device or the program that says it sent a call, from the User-Agent header, or null when it says nothing. */
export function senderOf(headers: unknown): string | null {
  if (typeof headers !== 'object' || headers === null) return null;
  const found = Object.entries(headers).find(([name]) => name.toLowerCase() === 'user-agent')?.[1] as unknown;
  if (typeof found !== 'string' || found.trim() === '') return null;
  const agent = found.trim();
  const product = (agent.split(/\s/)[0] ?? agent).slice(0, LONGEST - 20);
  const apple = /\b(iPhone|iPad|iPod)\b/.exec(agent)?.[1];
  if (apple !== undefined) {
    const version = /\bOS (\d+)[_.](\d+)/.exec(agent);
    return version === null ? apple : `${apple}, iOS ${version[1] ?? ''}.${version[2] ?? ''}`;
  }
  const android = /\bAndroid (\d+(?:\.\d+)?)(?:; ([^;)]+?)(?: Build\/[^)]*)?\))?/.exec(agent);
  if (android !== null) return `${android[2] === undefined || android[2] === 'K' ? 'Android device' : android[2].slice(0, 40)}, Android ${android[1] ?? ''}`;
  if (/^okhttp\//i.test(agent)) return `Android app (${product})`;
  if (/\bCFNetwork\//.test(agent)) return `Apple app (${product})`;
  if (/^Mozilla\//.test(agent)) {
    if (/\bMacintosh\b/.test(agent)) return 'Browser on a Mac';
    if (/\bWindows NT\b/.test(agent)) return 'Browser on Windows';
    if (/\bLinux\b/.test(agent)) return 'Browser on Linux';
  }
  return agent.slice(0, LONGEST);
}

/** The name of a response as the route shows it: a built-in has the name that Active response gives it. */
export const responseName = (name: string): string => BUILT_IN_RESPONSES[name]?.label ?? name;

/** The response that a call got, or who answered when it was not a route. */
export function responseLabel(entry: RequestEntry): string {
  const by = servedBy(entry);
  if (by !== 'mock') return SOURCE_NAMES[by];
  // The backend answered before the route chose, as it does without a valid sign-in.
  if (entry.matchedBy === undefined) return 'Backend';
  return entry.matchedBy === 'normal' || entry.scenario === undefined ? 'Normal' : responseName(entry.scenario);
}

/** The order of the engine's router: a written part of a path wins over a parameter. */
function writtenFirst(a: EndpointDef, b: EndpointDef): number {
  const [left, right] = [a.path.split('/'), b.path.split('/')];
  for (let index = 0; index < left.length; index += 1) {
    const [one, other] = [left[index]?.startsWith(':') === true, right[index]?.startsWith(':') === true];
    if (one !== other) return one ? 1 : -1;
  }
  return 0;
}
/** The route that a call reached, by its method and its path on this backend. */
export function routeOf(definition: Definition | undefined, method: string, url: string): EndpointDef | undefined {
  const basePath = typeof definition?.basePath === 'string' ? definition.basePath : undefined;
  const call = { method, url } as RequestEntry;
  return (definition?.endpoints ?? []).filter((endpoint) => forRoute(endpoint, basePath)(call)).sort(writtenFirst)[0];
}
