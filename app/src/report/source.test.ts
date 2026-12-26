import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDesktopSource } from './desktopSource';
import { browserSource } from './source';

const line = (time: number, msg: string) => JSON.stringify({ level: 30, time, msg });

function desktop(logs: Record<string, string[] | Error>) {
  const invoke = vi.fn((command: string, args?: Record<string, unknown>): Promise<unknown> => {
    if (command === 'list_backends') return Promise.resolve(Object.keys(logs).map((path) => ({ path })));
    if (command === 'engine_log') {
      const log = logs[String(args?.path)];
      return log instanceof Error ? Promise.reject(log) : Promise.resolve(log);
    }
    return Promise.resolve(null);
  });
  return { invoke, source: createDesktopSource(invoke as <T>(command: string, args?: Record<string, unknown>) => Promise<T>) };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('K2: where a report gets its facts', () => {
  it('reads the log of the backend that crashed', async () => {
    const { source } = desktop({ '/a': [line(9, 'a')], '/b': [line(1, 'b')] });
    expect(await source.engineLog('/b')).toEqual([line(1, 'b')]);
  });

  it('without a backend it takes the log that was written last', async () => {
    const { source } = desktop({ '/a': [line(5, 'a')], '/gone': new Error('no log'), '/b': [line(1, 'b'), line(9, 'b')], '/c': ['plain'] });
    expect(await source.engineLog(null)).toEqual([line(1, 'b'), line(9, 'b')]);
  });

  it('has no log when no backend has one', async () => {
    expect(await desktop({}).source.engineLog(null)).toEqual([]);
    expect(await desktop({ '/a': new Error('no log') }).source.engineLog('/a')).toEqual([]);
  });

  it('opens the page of an issue with the command that checks its address', async () => {
    const { invoke, source } = desktop({});
    await source.openIssue('https://example.test/issues/new?title=a');
    expect(invoke).toHaveBeenCalledWith('open_issue', { url: 'https://example.test/issues/new?title=a' });
  });

  it('a browser knows no home folder, and opens a new page that cannot reach this one', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const info = await browserSource.systemInfo();
    expect(info).toMatchObject({ system: 'Browser', systemVersion: navigator.userAgent, home: null, user: null });
    expect(await browserSource.lastProblem()).toBeNull();
    await browserSource.openIssue('https://example.test/');
    expect(open).toHaveBeenCalledWith('https://example.test/', '_blank', 'noopener,noreferrer');
  });
});
