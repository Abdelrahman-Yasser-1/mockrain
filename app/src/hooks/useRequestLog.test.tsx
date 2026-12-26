import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiProvider } from '../api/context';
import type { RequestEntry, RequestEvent } from '../api/types';
import { makeApi, RUNNING } from '../test/fakeApi';
import { useRequestLog } from './useRequestLog';

const entry = (id: number): RequestEntry => ({ id, at: new Date(Date.UTC(2026, 0, 1) + id).toISOString(), method: 'GET', url: '/a', status: 200, ms: 1, req: {}, res: {} });

function setup() {
  let push: (event: RequestEvent) => void = () => undefined;
  const api = makeApi({ onRequest: (handler) => { push = handler; return Promise.resolve(() => undefined); } });
  let renders = 0;
  const view = renderHook(() => { renders += 1; return useRequestLog(RUNNING.path); }, { wrapper: ({ children }: { children: ReactNode }) => <ApiProvider api={api}>{children}</ApiProvider> });
  return {
    ...view,
    renders: () => renders,
    /** Each entry comes in an event of its own, as from a server. */
    send: (from: number, to: number, backend = RUNNING.path) => { for (let id = from; id <= to; id += 1) act(() => { push({ backend, entry: entry(id) }); }); },
  };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('useRequestLog', () => {
  it('shows a request at once when it is quiet, and leaves out other backends', () => {
    const { result, send } = setup();
    send(1, 1);
    send(2, 2, '/work/other');
    expect(result.current.entries.map((item) => item.id)).toEqual([1]);
  });

  it('W4-AC-3: takes a burst of requests in a few steps and loses none', () => {
    const { result, send, renders } = setup();
    const before = renders();
    send(1, 1000);
    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current.entries).toHaveLength(1000);
    expect(renders() - before).toBeLessThan(40);
    act(() => { vi.advanceTimersByTime(1000); });
    send(1001, 1001);
    expect(result.current.entries).toHaveLength(1001);
  });

  it('forgets what waits when the screen closes', () => {
    const { send, unmount } = setup();
    send(1, 100);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
