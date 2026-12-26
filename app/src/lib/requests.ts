import type { RequestEntry } from '../api/types';

/** How many entries the view keeps. The server keeps only the last 500, so older ones are here while the view is open. */
export const MAX_ENTRIES = 10_000;
/** What the server sends again on every reconnect. The view never keeps less, or old entries would come back as new. */
const REPLAYED = 500;
/** The most text of entries the view keeps. One entry can hold two bodies of 32 KB. */
const MAX_CHARS = 64_000_000;

export type StatusFilter = 'all' | '2xx' | '3xx' | '4xx' | '5xx';

export interface Filters {
  /** `all` or an upper-case method. */
  method: string;
  status: StatusFilter;
  /** Case-insensitive text that must appear in the URL. */
  text: string;
}

export const NO_FILTERS: Filters = { method: 'all', status: 'all', text: '' };

/** A restarted server counts ids from 1 again, so the timestamp is part of the identity. */
export const entryKey = (entry: Pick<RequestEntry, 'id' | 'at'>): string => `${String(entry.id)}@${entry.at}`;

export type EntryLog = Readonly<{
  /** Oldest first. A new list after each change, so a view can compare it. */
  entries: readonly RequestEntry[];
  /** Adds entries at the end, without the ones already seen, and lets the oldest go when there are too many. */
  add: (batch: readonly RequestEntry[]) => void;
}>;

/** The entries of one view of the log. It takes them in batches, so its cost does not grow with what it holds. */
export function createEntryLog(limits: Readonly<{ entries: number; chars: number; atLeast: number }> = { entries: MAX_ENTRIES, chars: MAX_CHARS, atLeast: REPLAYED }): EntryLog {
  let entries: readonly RequestEntry[] = [];
  let sizes: readonly number[] = [];
  let chars = 0;
  const seen = new Set<string>();
  return {
    get entries() {
      return entries;
    },
    add: (batch) => {
      const fresh = batch.filter((entry) => {
        const key = entryKey(entry);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (fresh.length === 0) return;
      const all = [...entries, ...fresh];
      const allSizes = [...sizes, ...fresh.map((entry) => JSON.stringify(entry).length)];
      for (const size of allSizes.slice(sizes.length)) chars += size;
      let first = 0;
      while (all.length - first > limits.entries || (chars > limits.chars && all.length - first > limits.atLeast)) {
        const gone = all[first];
        if (gone !== undefined) seen.delete(entryKey(gone));
        chars -= allSizes[first] ?? 0;
        first += 1;
      }
      entries = first === 0 ? all : all.slice(first);
      sizes = first === 0 ? allSizes : allSizes.slice(first);
    },
  };
}

export function statusClass(status: number): StatusFilter {
  if (status >= 500) return '5xx';
  if (status >= 400) return '4xx';
  if (status >= 300) return '3xx';
  return '2xx';
}

export function filterEntries(entries: readonly RequestEntry[], filters: Filters): RequestEntry[] {
  const text = filters.text.trim().toLowerCase();
  return entries.filter(
    (entry) =>
      (filters.method === 'all' || entry.method === filters.method) &&
      (filters.status === 'all' || statusClass(entry.status) === filters.status) &&
      (text === '' || entry.url.toLowerCase().includes(text)),
  );
}

/** The distinct methods seen so far, for the filter's options. */
export function methodsSeen(entries: readonly RequestEntry[]): string[] {
  return [...new Set(entries.map((entry) => entry.method))].sort();
}

/** A body for the detail view: JSON indented, a cut body (a string with `truncated`) as text. */
export function bodyText(value: unknown, truncated: boolean | undefined): string {
  if (value === undefined) return '(empty)';
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  return truncated === true ? `${text}\n… (cut by the server: the body is too long)` : text;
}

/** One line about the delay and throttle a request got ("delayed 734 ms, download 500 kbps"), or `null` when it got none. */
export function networkNote(note: RequestEntry['network']): string | null {
  if (note === undefined) return null;
  const parts: string[] = [];
  if (note.timedOut === true) parts.push(`held ${String(note.delayMs ?? 0)} ms, then the connection was closed without an answer`);
  else if (note.delayMs !== undefined) parts.push(`delayed ${String(note.delayMs)} ms${note.delaySource === undefined ? '' : ` (${note.delaySource})`}`);
  if (note.downloadKbps !== undefined) parts.push(`download ${String(note.downloadKbps)} kbps`);
  if (note.uploadKbps !== undefined) parts.push(`upload ${String(note.uploadKbps)} kbps`);
  if (note.testMode === true) parts.push('test mode: no delay or throttling');
  return parts.length === 0 ? null : parts.join(', ');
}
