import { describe, expect, it } from 'vitest';

import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { RequestEntry } from '../api/types';
import { matchSends } from './sends';

const at = (ms: number) => new Date(Date.UTC(2026, 0, 1, 9, 0, 0, ms)).toISOString();
const logged = (id: number, ms: number, patch: Partial<RequestEntry> = {}): RequestEntry => ({ id, at: at(ms), method: 'GET', url: '/notes?page=2', status: 200, ms: 3, req: {}, res: {}, ...patch });
const sent = (ms: number, patch: Partial<RunnerHistoryRow> = {}): RunnerHistoryRow => ({ id: `h${String(ms)}`, at: at(ms), source: 'route', status: 200, totalMs: 10, request: { method: 'GET', url: '{{baseUrl}}/notes?page=2', headers: [] }, ...patch });
const ids = (entries: readonly RequestEntry[], history: readonly RunnerHistoryRow[]) => [...matchSends(entries, history).keys()].map((entry) => entry.id).sort();

describe('the calls that this app sent, from the history', () => {
  it('finds a call by its method, path, status and time', () => {
    expect(ids([logged(1, 3, { source: 'schema' }), logged(2, 4)], [sent(0)])).toEqual([2]);
    expect(ids([logged(1, 4), logged(2, 500)], [sent(0)])).toEqual([1]);
    expect(ids([logged(1, 4, { method: 'POST' }), logged(2, 4, { url: '/other' }), logged(3, 4, { status: 500 })], [sent(0)])).toEqual([]);
  });
  it('W4-AC-1: says which send a call belongs to, so that its source is known', () => {
    const [route, draft, request] = [sent(0), sent(100, { source: 'draft' }), sent(200, { source: 'request' })];
    const entries = [logged(1, 4), logged(2, 104), logged(3, 204), logged(4, 300)];
    const found = matchSends(entries, [request, draft, route]);
    expect(entries.map((entry) => found.get(entry)?.source)).toEqual(['route', 'draft', 'request', undefined]);
  });
  it('takes a call for one entry only, so a call of the app at the same time still counts', () => {
    expect(ids([logged(1, 2), logged(2, 4)], [sent(0)])).toEqual([1]);
    expect(ids([logged(1, 2), logged(2, 4)], [sent(1), sent(0)])).toEqual([1, 2]);
  });
  it('reads a query that the history hides, and skips a call without a response', () => {
    expect(ids([logged(1, 4)], [sent(0, { request: { method: 'GET', url: '{{baseUrl}}/notes?token=[REDACTED]', headers: [] } })])).toEqual([1]);
    expect(ids([logged(1, 4)], [{ id: 'x', at: at(0), source: 'route', error: 'closed', request: { method: 'GET', url: '{{baseUrl}}/notes', headers: [] } }])).toEqual([]);
  });
  it('finds a call also when the log is not in the order of time', () => {
    expect(ids([logged(1, 900), logged(2, 4), logged(3, 600)], [sent(0), sent(598)])).toEqual([2, 3]);
  });
  it('tells two calls with the same id apart, because a server that starts again counts from 1', () => {
    const [before, after] = [logged(1, 4), logged(1, 5000)];
    expect([...matchSends([before, after], [sent(4998)]).keys()]).toEqual([after]);
  });
  it('W4-AC-3: looks at each entry of a long log a few times at most, not once for each send', () => {
    let reads = 0;
    const entries = Array.from({ length: 10_000 }, (_, id) =>
      Object.defineProperty(logged(id, id * 20), 'at', { get: () => { reads += 1; return at(id * 20); } }));
    const history = Array.from({ length: 600 }, (_, index) => sent(index * 300, { id: `h${String(index)}` }));
    expect(matchSends(entries, history).size).toBe(600);
    expect(reads).toBeLessThan(50_000);
  });
});
