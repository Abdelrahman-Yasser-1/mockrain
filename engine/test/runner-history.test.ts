import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { HISTORY_FILE, MAX_HISTORY, MAX_HISTORY_BYTES, MAX_HISTORY_ENTRY_BYTES, RunnerHistory } from '../src/runner/history.ts';
import type { RunnerHistoryEntry } from '../src/shared/admin-api.ts';

import { tempDir } from './helpers.ts';

const AT = '2026-12-25T10:00:00.000Z';
const get = (url: string, more: Partial<RunnerHistoryEntry> = {}): RunnerHistoryEntry => ({ at: AT, request: { method: 'GET', url, headers: [] }, ...more });
const urls = (list: readonly Pick<RunnerHistoryEntry, 'request'>[]): string[] => list.map((entry) => entry.request.url);

/** A history in a fresh `.data` folder, with the text of its file when the test starts from one. */
function open(text?: string): { history: RunnerHistory; file: string; dataDir: string; problems: string[] } {
  const dataDir = join(tempDir(), '.data');
  mkdirSync(dataDir);
  const file = join(dataDir, HISTORY_FILE);
  if (text !== undefined) writeFileSync(file, text);
  const problems: string[] = [];
  return { history: new RunnerHistory(dataDir, (problem) => problems.push(problem)), file, dataDir, problems };
}
const stored = (file: string): Record<string, unknown>[] => JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>[];

describe('T17.N5 the history of sent requests: entries', () => {
  it('lists the newest first, each with an id and a source, also when two were sent in the same millisecond', () => {
    const { history } = open();
    history.record(get('/one', { source: 'request' }));
    history.record(get('/two', { source: 'route', response: 'empty' }));
    history.record(get('/two', { source: 'route', response: 'empty' }));
    const list = history.list();
    expect(urls(list)).toEqual(['/two', '/two', '/one']);
    expect(list.map((entry) => entry.source)).toEqual(['route', 'route', 'request']);
    expect(list[0]?.response).toBe('empty');
    expect(new Set(list.map((entry) => entry.id)).size).toBe(3);
    expect(urls(history.list('request'))).toEqual(['/one']);
  });

  it('removes one entry by its id, keeps the others, and says when there is none', () => {
    const { history } = open();
    for (const url of ['/one', '/two', '/three']) history.record(get(url));
    const middle = history.list()[1]?.id ?? '';
    // An entry that arrives after the list was read does not move the removal to another entry.
    history.record(get('/four'));
    expect(history.remove(middle)).toBe(true);
    expect(urls(history.list())).toEqual(['/four', '/three', '/one']);
    expect(history.remove(middle)).toBe(false);
  });

  it('clears everything, or only one source', () => {
    const { history, file } = open();
    history.record(get('/one', { source: 'request' }));
    history.record(get('/two', { source: 'route' }));
    history.clear('request');
    expect(urls(history.list())).toEqual(['/two']);
    history.clear();
    expect(history.list()).toEqual([]);
    expect(existsSync(file)).toBe(false);
    history.clear(); // nothing to clear is no error
  });
});

describe('T17.N5 the history of sent requests: limits', () => {
  it('keeps the newest 200 of each source, so sends from routes never push out those of Requests', () => {
    const { history } = open();
    history.record(get('/kept', { source: 'request' }));
    for (let index = 0; index < MAX_HISTORY + 5; index += 1) history.record(get(`/route/${String(index)}`, { source: 'route' }));
    expect(urls(history.list('request'))).toEqual(['/kept']);
    const routes = history.list('route');
    expect(routes).toHaveLength(MAX_HISTORY);
    expect(routes[0]?.request.url).toBe(`/route/${String(MAX_HISTORY + 4)}`);
    expect(routes.at(-1)?.request.url).toBe('/route/5');
  });

  it('drops the oldest entries when the file would grow too large, never the whole history', () => {
    const { history, file } = open();
    const body = { kind: 'text' as const, text: 'x'.repeat(MAX_HISTORY_ENTRY_BYTES - 2000) };
    for (let index = 0; index < 8; index += 1) history.record({ at: AT, request: { method: 'POST', url: `/${String(index)}`, headers: [], body } });
    const list = history.list();
    expect(urls(list).slice(0, 3)).toEqual(['/7', '/6', '/5']);
    expect(list.length).toBeLessThan(8);
    expect(readFileSync(file).length).toBeLessThanOrEqual(MAX_HISTORY_BYTES);
  });

  it('keeps an entry whose body is too large without the body, and says so', () => {
    const { history } = open();
    history.record(get('/before'));
    history.record({ at: AT, request: { method: 'POST', url: '/big', headers: [], body: { kind: 'text', text: 'x'.repeat(MAX_HISTORY_ENTRY_BYTES + 1) } } });
    const [big, before] = history.list();
    expect(big).toMatchObject({ request: { method: 'POST', url: '/big' }, bodyLeftOut: true });
    expect(big?.request.body).toBeUndefined();
    expect(before?.request.url).toBe('/before');
  });
});

describe('T17.N5 the history of sent requests: files from other versions, and damaged ones', () => {
  it('N5-AC-2: opens a history file from before, and its entries count as `request`', () => {
    const old = [get('/two', { status: 200, totalMs: 3, size: 2, environment: 'Local' }), get('/one', { error: 'refused' }), get('/one', { error: 'refused' })];
    const { history, file } = open(`${JSON.stringify(old)}\n`);
    const list = history.list();
    expect(list.map(({ id: _id, ...entry }) => entry)).toEqual(old.map((entry) => ({ ...entry, source: 'request' })));
    expect(urls(history.list('request'))).toEqual(['/two', '/one', '/one']);
    // Their ids stay the same from one read to the next, and after a new entry is written.
    const ids = list.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(3);
    expect(history.list().map((entry) => entry.id)).toEqual(ids);
    history.record(get('/new', { source: 'route' }));
    expect(history.list().slice(1).map((entry) => entry.id)).toEqual(ids);
    expect(history.remove(ids[1] ?? '')).toBe(true);
    expect(stored(file)).toHaveLength(3);
  });

  it('keeps an entry with a source of a newer version as it is, and lists it as `other`', () => {
    const { history, file } = open(JSON.stringify([{ id: 'n1', ...get('/new'), source: 'schedule', plan: 'nightly' }, get('/old')]));
    expect(history.list().map((entry) => entry.source)).toEqual(['other', 'request']);
    expect(urls(history.list('request'))).toEqual(['/old']);
    history.record(get('/sent', { source: 'request' }));
    expect(stored(file)[1]).toMatchObject({ id: 'n1', source: 'schedule', plan: 'nightly' });
  });

  it('leaves out only the entries it cannot read', () => {
    const { history } = open(JSON.stringify([null, 7, { at: AT }, { at: AT, request: { method: 'GET', url: '/x', headers: [null] } }, get('/good')]));
    expect(urls(history.list())).toEqual(['/good']);
  });

  it('starts again after a file that is no history, and a send is never refused for it', () => {
    for (const text of ['[{"at":', '{"entries":[]}', '']) {
      const { history, problems } = open(text);
      expect(history.list()).toEqual([]);
      expect(history.remove('x')).toBe(false);
      history.record(get('/after'));
      expect(urls(history.list())).toEqual(['/after']);
      expect(problems).toEqual([]);
    }
  });

  it('reports a file that cannot be written instead of throwing', () => {
    const { dataDir } = open();
    const problems: string[] = [];
    new RunnerHistory(join(dataDir, 'missing'), (problem) => problems.push(problem)).record(get('/one'));
    expect(problems).toHaveLength(1);
  });
});
