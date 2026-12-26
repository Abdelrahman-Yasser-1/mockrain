import { describe, expect, it } from 'vitest';

import type { RequestEntry } from '../api/types';

import { bodyText, createEntryLog, filterEntries, MAX_ENTRIES, methodsSeen, NO_FILTERS, statusClass } from './requests';

const entry = (id: number, overrides: Partial<RequestEntry> = {}): RequestEntry => ({
  id,
  at: `2026-01-01T00:00:${String(id % 60).padStart(2, '0')}.000Z`,
  method: 'GET',
  url: '/products',
  status: 200,
  ms: 3,
  req: { headers: {}, body: undefined },
  res: { body: { ok: true } },
  ...overrides,
});

describe('createEntryLog', () => {
  it('appends new entries and ignores one it has already seen', () => {
    const log = createEntryLog();
    log.add([entry(1)]);
    const before = log.entries;
    log.add([entry(1)]);
    expect(log.entries).toBe(before);
    log.add([entry(1), entry(2), entry(2)]);
    expect(log.entries.map((item) => item.id)).toEqual([1, 2]);
  });

  it('treats a restarted server (ids from 1 again, new time) as new entries', () => {
    const log = createEntryLog();
    log.add([entry(1), entry(1, { at: '2026-02-01T00:00:00.000Z' })]);
    expect(log.entries).toHaveLength(2);
  });

  it('W4-AC-3: keeps the newest 10,000', () => {
    const log = createEntryLog();
    log.add(Array.from({ length: MAX_ENTRIES + 5 }, (_, index) => entry(index + 1, { at: `t${String(index)}` })));
    expect(MAX_ENTRIES).toBe(10_000);
    expect(log.entries).toHaveLength(MAX_ENTRIES);
    expect(log.entries[0]?.id).toBe(6);
  });

  it('W4-AC-3: lets the oldest go when the bodies take too much memory, but keeps what the server sends again', () => {
    const large = (id: number) => entry(id, { at: `t${String(id)}`, res: { body: 'x'.repeat(1000) } });
    const log = createEntryLog({ entries: 100, chars: 20_000, atLeast: 5 });
    log.add(Array.from({ length: 50 }, (_, index) => large(index + 1)));
    expect(log.entries.length).toBeGreaterThan(5);
    expect(log.entries.length).toBeLessThan(20);
    expect(log.entries.at(-1)?.id).toBe(50);
    const small = createEntryLog({ entries: 100, chars: 100, atLeast: 5 });
    small.add(Array.from({ length: 50 }, (_, index) => large(index + 1)));
    expect(small.entries.map((item) => item.id)).toEqual([46, 47, 48, 49, 50]);
    small.add([large(46)]);
    expect(small.entries).toHaveLength(5);
  });
});

describe('filterEntries', () => {
  const list = [
    entry(1),
    entry(2, { method: 'POST', url: '/auth/login', status: 400 }),
    entry(3, { url: '/Products/9', status: 404 }),
    entry(4, { status: 503 }),
  ];

  it('returns everything without filters', () => {
    expect(filterEntries(list, NO_FILTERS)).toHaveLength(4);
  });

  it('filters by method, status class and path text together', () => {
    expect(filterEntries(list, { ...NO_FILTERS, method: 'POST' }).map((e) => e.id)).toEqual([2]);
    expect(filterEntries(list, { ...NO_FILTERS, status: '4xx' }).map((e) => e.id)).toEqual([2, 3]);
    expect(filterEntries(list, { ...NO_FILTERS, text: 'PRODUCTS' }).map((e) => e.id)).toEqual([1, 3, 4]);
    expect(filterEntries(list, { method: 'GET', status: '4xx', text: 'products' }).map((e) => e.id)).toEqual([3]);
  });
});

describe('helpers', () => {
  it('classes statuses', () => {
    expect([200, 301, 404, 500].map(statusClass)).toEqual(['2xx', '3xx', '4xx', '5xx']);
  });

  it('lists methods seen, sorted', () => {
    expect(methodsSeen([entry(1), entry(2, { method: 'POST' }), entry(3)])).toEqual(['GET', 'POST']);
  });

  it('renders bodies, marking a cut one', () => {
    expect(bodyText(undefined, undefined)).toBe('(empty)');
    expect(bodyText({ a: 1 }, undefined)).toBe('{\n  "a": 1\n}');
    expect(bodyText('{"a":1', true)).toContain('cut by the server');
  });
});
