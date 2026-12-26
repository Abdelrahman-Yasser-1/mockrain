import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ApiProvider } from '../api/context';
import type { HttpReply, RequestEntry } from '../api/types';
import { clearDrafts, useDrafts } from '../hooks/useKeptDraft';
import { makeApi, reply } from '../test/fakeApi';
import type { BuiltRequest } from './tryIt';
import { callKeys, useCalls, useLastCall } from './useCalls';

const SHOP = '/work/shop';
const built = (path: string): BuiltRequest => ({ request: { method: 'GET', path, headers: [], body: null }, path, leftOut: [], allHeaders: [] });
const logged = (id: number): RequestEntry => ({ id, at: '2026-12-26T10:00:00Z', method: 'GET', url: '/a', status: 200, ms: 1, req: {}, res: {} });

/** Every call waits until the test answers it. */
function setup() {
  const waiting: { resolve: (value: HttpReply) => void; reject: (error: Error) => void }[] = [];
  const api = makeApi({ tryIt: () => new Promise((resolve, reject) => { waiting.push({ resolve, reject }); }) });
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}><ApiProvider api={api}>{children}</ApiProvider></QueryClientProvider>;
  const calls = renderHook(() => useCalls(SHOP), { wrapper });
  const last = (id: string) => renderHook(() => useLastCall(SHOP, id), { wrapper }).result;
  const drafts = renderHook(() => useDrafts(), { wrapper }).result;
  const send = (id: string, path: string, find = vi.fn(() => Promise.resolve<RequestEntry | undefined>(undefined))) =>
    act(async () => { void calls.result.current.send(id, { source: 'try', make: () => Promise.resolve(built(path)), find }); await Promise.resolve(); });
  const answer = (index: number, text: string) => act(async () => { waiting[index]?.resolve(reply(text)); await Promise.resolve(); });
  return { api, client, calls, last, drafts, send, answer, waiting };
}
const bodyOf = (call: ReturnType<typeof useLastCall>) => (call?.outcome?.kind === 'reply' ? call.outcome.reply.body : call?.outcome?.kind);

describe('T17.W3b: the last call of each route', () => {
  it('keeps the response with its own route, also when another one is open or the screen has closed', async () => {
    const { calls, last, send, answer } = setup();
    const [a, b] = [last('a'), last('b')];
    await send('a', '/a');
    expect(a.current).toMatchObject({ running: true, outcome: null });
    expect(b.current).toBeNull();
    calls.unmount();
    await answer(0, 'for a');
    expect(bodyOf(a.current)).toBe('for a');
    expect(a.current?.running).toBe(false);
    expect(b.current).toBeNull();
  });

  it('shows the last of two quick sends, whichever responds first', async () => {
    const { last, send, answer } = setup();
    const a = last('a');
    await send('a', '/first');
    await send('a', '/second');
    await answer(1, 'second');
    await answer(0, 'first');
    expect(bodyOf(a.current)).toBe('second');
    await send('a', '/third');
    expect(a.current?.running).toBe(true);
    expect(bodyOf(a.current)).toBe('second');
  });

  it('stops waiting on Cancel, and a late response changes nothing', async () => {
    const { calls, last, send, answer } = setup();
    const a = last('a');
    await send('a', '/a');
    act(() => { calls.result.current.cancel('a'); });
    expect(a.current).toMatchObject({ running: false, outcome: { kind: 'cancelled' } });
    await answer(0, 'late');
    expect(a.current?.outcome).toEqual({ kind: 'cancelled' });
  });

  it('forgets the response of a closed tab, and of a person who signed out', async () => {
    const { client, drafts, last, send, answer } = setup();
    const [a, b] = [last('a'), last('b')];
    await send('a', '/a');
    await send('b', '/b');
    act(() => { drafts.current.take([callKeys(SHOP, 'a').last]); });
    act(() => { clearDrafts(client); });
    await answer(0, 'late');
    await answer(1, 'late');
    expect([a.current, b.current]).toEqual([null, null]);
  });

  it('says why a call failed, with the record of the log when there is one', async () => {
    const { last, send, waiting } = setup();
    const a = last('a');
    await send('a', '/a', vi.fn(() => Promise.resolve(logged(7))));
    await act(async () => { waiting[0]?.reject(new Error('socket hang up')); await Promise.resolve(); });
    expect(a.current).toMatchObject({ running: false, ownIds: [7], outcome: { kind: 'failed', error: 'socket hang up', entry: { id: 7 } } });
  });

  it('does not send a call that could not be made, and says why', async () => {
    const { api, calls, last } = setup();
    const a = last('a');
    await act(() => calls.result.current.send('a', { source: 'draft', make: () => Promise.reject(new Error('No token was issued.')), find: vi.fn() }));
    expect(a.current?.outcome).toMatchObject({ kind: 'failed', error: 'No token was issued.' });
    expect(api.tryIt).not.toHaveBeenCalled();
  });

  it('remembers which records of the log are its own, also of a call that was replaced', async () => {
    const { last, send, answer } = setup();
    const a = last('a');
    await send('a', '/a', vi.fn(() => Promise.resolve(logged(1))));
    await send('a', '/a', vi.fn(() => Promise.resolve(logged(2))));
    await answer(1, 'two');
    await answer(0, 'one');
    expect(a.current?.ownIds).toEqual([2, 1]);
  });
});
