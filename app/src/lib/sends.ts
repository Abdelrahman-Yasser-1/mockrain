import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { RequestEntry } from '../api/types';

/** The history writes the time before a send and the log the time when it came, both to the millisecond. */
const SLACK = 20;
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pathOf = (url: string): string => url.split('?')[0] ?? url;
/** The path as the history keeps it: after `{{baseUrl}}` or a server's name. A variable in it can be any text. */
const pathPattern = (url: string): RegExp => {
  const path = pathOf(url).replace(/^(?:\{\{baseUrl\}\}|[a-z]+:\/\/[^/]+)/i, '');
  return new RegExp(`^${path.split(/\{\{[^}]*\}\}/).map(escape).join('[^/]*')}$`);
};

type Timed = Readonly<{ entry: RequestEntry; time: number }>;
/** The place of the first item that is not before `time`. */
function firstFrom(list: readonly Timed[], time: number): number {
  let [low, high] = [0, list.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((list[middle]?.time ?? Infinity) < time) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * The requests of the log that were sent from this app and not from the person's own (T17.W3c), each with its send in
 * the history. The log does not say who sent a request, but the history has each send, so they are compared by method,
 * path, status and time. A send stands for one request, so a request of the person's app at the same moment is still
 * theirs. The log can hold thousands of requests, so each send looks only at the ones of its moment.
 */
export function matchSends(entries: readonly RequestEntry[], history: readonly RunnerHistoryRow[]): ReadonlyMap<RequestEntry, RunnerHistoryRow> {
  const found = new Map<RequestEntry, RunnerHistoryRow>();
  if (history.length === 0) return found;
  const groups = new Map<string, Timed[]>();
  for (const entry of entries) {
    if (entry.source === 'schema') continue;
    const kind = `${entry.method.toUpperCase()} ${String(entry.status)}`;
    const group = groups.get(kind);
    const timed = { entry, time: Date.parse(entry.at) };
    if (group === undefined) groups.set(kind, [timed]);
    else group.push(timed);
  }
  for (const group of groups.values()) group.sort((a, b) => a.time - b.time);
  for (const row of [...history].reverse()) {
    const { at, totalMs, status, request } = row;
    if (totalMs === undefined || status === undefined) continue;
    const group = groups.get(`${request.method.toUpperCase()} ${String(status)}`);
    if (group === undefined) continue;
    const start = Date.parse(at);
    const path = pathPattern(request.url);
    for (let index = firstFrom(group, start); index < group.length; index += 1) {
      const item = group[index];
      if (item === undefined || item.time > start + totalMs + SLACK) break;
      if (found.has(item.entry) || !path.test(pathOf(item.entry.url))) continue;
      found.set(item.entry, row);
      break;
    }
  }
  return found;
}
