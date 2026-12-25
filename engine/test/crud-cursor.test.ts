import { afterEach, describe, expect, it } from 'vitest';

import { alerts, mine, open, problemsOf, RIVER, start, type Call } from './crud-helpers.ts';
import { stopAll } from './helpers.ts';

afterEach(stopAll);

const feed = { path: '/feed', method: 'GET', action: 'list', listShape: 'cursor' };
type Page = { alerts: { id: number; title: string }[]; next: number | null };
const page = async (call: Call, query = ''): Promise<Page> => (await call(`GET /feed${query}`)).body as unknown as Page;
const ids = (from: Page): number[] => from.alerts.map((row) => row.id);

/** A table with rows 1 to `count`, all made in the same millisecond. */
const filled = (count: number, route = open(feed)) => {
  const base = alerts([route]);
  const seed = Array.from({ length: count }, (_, i) => ({ owner: RIVER, title: `Alert ${String(i + 1)}`, readAt: '2026-01-02T03:04:05.000Z', read: i % 2 === 0 }));
  return { ...base, collections: [{ ...base.collections![0]!, seed }] };
};

describe('N4: list shape cursor', () => {
  it('reads newest first, page by page, and ends with next null', async () => {
    const { guest } = await start(filled(5));
    const first = await page(guest, '?limit=2');
    expect(Object.keys(first)).toEqual(['alerts', 'next']);
    expect([ids(first), first.next]).toEqual([[5, 4], 4]);
    const second = await page(guest, '?limit=2&before=4');
    expect([ids(second), second.next]).toEqual([[3, 2], 2]);
    const last = await page(guest, '?limit=2&before=2');
    expect([ids(last), last.next]).toEqual([[1], null]);
    // A last page that is exactly full is still the last one.
    expect(await page(guest, '?limit=5')).toMatchObject({ next: null });
    expect(await page(guest)).toMatchObject({ next: null });
  });

  it('N4-AC-1: reads to the end without a missing or repeated row while rows arrive and disappear', async () => {
    const { guest, backend } = await start(filled(20));
    const { store } = backend.engine;
    const seen: number[] = [];
    const removed = new Set<number>();
    let next: number | null = null;
    do {
      const current: Page = await page(guest, `?limit=3${next === null ? '' : `&before=${String(next)}`}`);
      seen.push(...ids(current));
      next = current.next;
      // New rows arrive on top. The row that `before` points at, one already read and one not yet read disappear.
      store.insert('alerts', { title: 'New' });
      store.insert('alerts', { title: 'New' });
      if (next !== null) {
        for (const id of [next, next + 1, next - 2]) if (store.remove('alerts', id) && !seen.includes(id)) removed.add(id);
      }
    } while (next !== null);
    expect(new Set(seen).size).toBe(seen.length);
    expect(removed.size).toBeGreaterThan(2);
    expect(seen).toEqual(Array.from({ length: 20 }, (_, i) => 20 - i).filter((id) => !removed.has(id)));
  });

  it('does not give the id of a deleted newest row to a new one', async () => {
    const { guest, backend } = await start(filled(3));
    backend.engine.store.remove('alerts', 3);
    backend.engine.store.insert('alerts', { title: 'New' });
    expect(ids(await page(guest))).toEqual([4, 2, 1]);
  });

  it('filters and searches, and keeps to where and the owner', async () => {
    const { guest } = await start(filled(6, open({ ...feed, where: { read: true } })));
    const first = await page(guest, '?limit=1&q=alert');
    expect([ids(first), first.next]).toEqual([[5], 5]);
    expect(ids(await page(guest, '?title=Alert%203'))).toEqual([3]);
    await stopAll();
    const { river, ocean, guest: stranger } = await start(alerts([mine(feed)]));
    expect(ids(await page(river))).toEqual([4, 2, 1]);
    // Another person's position tells nothing about their rows.
    expect(ids(await page(ocean, '?before=4'))).toEqual([3]);
    expect((await stranger('GET /feed')).status).toBe(401);
  });

  it('takes a limit from 1 to 100 and any id as before', async () => {
    const { guest } = await start(filled(105));
    expect(ids(await page(guest))).toHaveLength(30);
    expect(ids(await page(guest, '?limit=1'))).toEqual([105]);
    expect(ids(await page(guest, '?limit=100'))).toHaveLength(100);
    // An id that never existed is a position too.
    expect(ids(await page(guest, '?limit=1&before=123456789012'))).toEqual([105]);
    expect(await page(guest, '?before=1')).toEqual({ alerts: [], next: null });
    for (const [query, path] of [['limit=0', 'limit'], ['limit=101', 'limit'], ['limit=x', 'limit'], ['limit=', 'limit'], ['before=0', 'before'], ['before=x', 'before'], ['before=', 'before']]) {
      expect(await guest(`GET /feed?${String(query)}`), query).toMatchObject({ status: 400, body: { errors: [{ path: `query.${String(path)}` }] } });
    }
  });

  it('refuses another order and page numbers, and says why', async () => {
    const { guest } = await start(filled(3));
    for (const name of ['sort', 'sortBy', 'order', 'skip', 'page', 'pageSize']) {
      expect(await guest(`GET /feed?${name}=1`), name).toMatchObject({
        status: 400,
        body: { errors: [{ path: `query.${name}`, message: 'This list is always newest first and pages with "before". For another order or page numbers, use the list shape "dummyjson" or "paged".' }] },
      });
    }
  });

  it('shows an empty table as an empty last page', async () => {
    const { guest } = await start(filled(0));
    expect(await page(guest)).toEqual({ alerts: [], next: null });
  });
});

describe('N4: the file refuses a cursor that cannot work', () => {
  it.each([
    [open({ path: '/a/:id', method: 'GET', action: 'get', listShape: 'cursor' }), 'listShape: Only a list has pages. Remove "listShape", or set action to "list".'],
    [open({ ...feed, defaultLimit: 101 }), 'defaultLimit: A cursor page holds at most 100 rows. Use 100 or less.'],
  ])('%#', (route, message) => {
    expect(problemsOf(route)).toContain(message);
  });

  it('for a table named next', () => {
    const route = open({ ...feed, collection: 'next' });
    expect(problemsOf(route, { collections: [{ name: 'next' }] })).toContain('listShape: The response has its own "next", so a table named "next" cannot use this shape. Rename the table.');
  });
});
