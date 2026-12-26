import { describe, expect, it } from 'vitest';

import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { RequestEntry } from '../api/types';
import { ownCalls } from './ownCalls';

const at = (ms: number) => new Date(Date.UTC(2026, 0, 1, 9, 0, 0, ms)).toISOString();
const logged = (id: number, ms: number, patch: Partial<RequestEntry> = {}): RequestEntry => ({ id, at: at(ms), method: 'GET', url: '/notes?page=2', status: 200, ms: 3, req: {}, res: {}, ...patch });
const sent = (ms: number, patch: Partial<RunnerHistoryRow> = {}): RunnerHistoryRow => ({ id: `h${String(ms)}`, at: at(ms), source: 'route', status: 200, totalMs: 10, request: { method: 'GET', url: '{{baseUrl}}/notes?page=2', headers: [] }, ...patch });

describe('the calls that this app sent, from the history', () => {
  it('finds a call by its method, path, status and time', () => {
    expect([...ownCalls([logged(1, 4), logged(2, 500)], [sent(0)])]).toEqual([1]);
    expect(ownCalls([logged(1, 4, { method: 'POST' }), logged(2, 4, { url: '/other' }), logged(3, 4, { status: 500 })], [sent(0)]).size).toBe(0);
  });
  it('takes a call for one entry only, so a call of the app at the same time still counts', () => {
    expect([...ownCalls([logged(1, 2), logged(2, 4)], [sent(0)])]).toEqual([1]);
    expect([...ownCalls([logged(1, 2), logged(2, 4)], [sent(1), sent(0)])].sort()).toEqual([1, 2]);
  });
  it('counts the test of a draft, and leaves out Requests, which is an app of its own here', () => {
    expect(ownCalls([logged(1, 4)], [sent(0, { source: 'draft' })]).size).toBe(1);
    expect(ownCalls([logged(1, 4)], [sent(0, { source: 'request' })]).size).toBe(1);
  });
  it('reads a query that the history hides, and skips a call without a response', () => {
    expect(ownCalls([logged(1, 4)], [sent(0, { request: { method: 'GET', url: '{{baseUrl}}/notes?token=[REDACTED]', headers: [] } })]).size).toBe(1);
    expect(ownCalls([logged(1, 4)], [{ id: 'x', at: at(0), source: 'route', error: 'closed', request: { method: 'GET', url: '{{baseUrl}}/notes', headers: [] } }]).size).toBe(0);
  });
});
