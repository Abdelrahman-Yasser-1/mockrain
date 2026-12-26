import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { RequestEntry } from '../api/types';

/** The history writes the time before a send and the log the time when it came, both to the millisecond. */
const SLACK = 20;
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The path as the history keeps it: after `{{baseUrl}}` or a server's name. A variable in it can be any text. */
const pathPattern = (url: string): RegExp => {
  const path = (url.split('?')[0] ?? '').replace(/^(?:\{\{baseUrl\}\}|[a-z]+:\/\/[^/]+)/i, '');
  return new RegExp(`^${path.split(/\{\{[^}]*\}\}/).map(escape).join('[^/]*')}$`);
};

/**
 * The requests of the log that were sent from this app and not from the person's own (T17.W3c). The log does not say who
 * sent a request, but the history has each send, so they are compared by method, path, status and time. A send stands for
 * one request, so a request of the person's app at the same moment is still theirs.
 */
export function ownCalls(entries: readonly RequestEntry[], history: readonly RunnerHistoryRow[]): ReadonlySet<number> {
  const own = new Set<number>();
  for (const { at, totalMs, status, request } of [...history].reverse()) {
    if (totalMs === undefined || status === undefined) continue;
    const start = Date.parse(at);
    const path = pathPattern(request.url);
    const found = entries.find(
      (entry) =>
        !own.has(entry.id) &&
        entry.status === status &&
        entry.method.toUpperCase() === request.method.toUpperCase() &&
        Date.parse(entry.at) >= start &&
        Date.parse(entry.at) <= start + totalMs + SLACK &&
        path.test(entry.url.split('?')[0] ?? entry.url),
    );
    if (found !== undefined) own.add(found.id);
  }
  return own;
}
