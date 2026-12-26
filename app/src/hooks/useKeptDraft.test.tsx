import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';

import { clearDrafts, useChangedDrafts, useDraftCount, useDrafts, useKeptDraft } from './useKeptDraft';

function windowOf() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return (key: string) => renderHook(({ name }) => useKeptDraft<{ port: string }>(name), { wrapper, initialProps: { name: key } });
}

it('S8-AC-10: keeps unsaved edits after the screen closes, until they are cleared', () => {
  const open = windowOf();
  const first = open('settings:/work/shop');
  expect(first.result.current[0]).toBeNull();
  act(() => { first.result.current[1]({ port: '1' }); });
  act(() => { first.result.current[1]((edits) => ({ port: `${edits?.port ?? ''}2` })); });
  first.unmount();
  const again = open('settings:/work/shop');
  expect(again.result.current[0]).toEqual({ port: '12' });
  act(() => { again.result.current[1](null); });
  again.unmount();
  expect(open('settings:/work/shop').result.current[0]).toBeNull();
});

it('S8-AC-10: keeps each backend and each window apart, and follows its key', () => {
  const open = windowOf();
  const shop = open('settings:/work/shop');
  act(() => { shop.result.current[1]({ port: '1' }); });
  expect(open('settings:/work/blog').result.current[0]).toBeNull();
  expect(windowOf()('settings:/work/shop').result.current[0]).toBeNull();
  shop.rerender({ name: 'settings:/work/blog' });
  expect(shop.result.current[0]).toBeNull();
  shop.rerender({ name: 'settings:/work/shop' });
  expect(shop.result.current[0]).toEqual({ port: '1' });
});

it('S8-AC-10: clearDrafts drops the kept drafts for a window, so one account leaves nothing to the next', () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const a = renderHook(() => useKeptDraft<{ token: string }>('request:/work/shop:ep'), { wrapper });
  const b = renderHook(() => useKeptDraft<{ secret: string }>('settings:/work/shop'), { wrapper });
  act(() => { a.result.current[1]({ token: 'abc' }); b.result.current[1]({ secret: 'pw' }); });
  expect(a.result.current[0]).toEqual({ token: 'abc' });
  act(() => { clearDrafts(client); });
  expect(a.result.current[0]).toBeNull();
  expect(b.result.current[0]).toBeNull();
});

it('W2: counts the unsaved edits of one backend', () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const count = renderHook(() => useDraftCount('C:\\work\\shop'), { wrapper });
  const keep = (key: string, value: unknown) => {
    const { result } = renderHook(() => useKeptDraft<unknown>(key), { wrapper });
    act(() => { result.current[1](value); });
  };
  expect(count.result.current).toBe(0);
  keep('settings:C:\\work\\shop', { base: { port: 1 }, edited: { port: 2 } });
  keep('responses:C:\\work\\shop:get.products', { base: {}, edited: { status: 404 } });
  expect(count.result.current).toBe(2);
  // Another backend whose folder starts the same, the message box of a live route, and an edit put back by hand.
  keep('settings:C:\\work\\shop2', { base: { port: 1 }, edited: { port: 2 } });
  keep('connect:C:\\work\\shop:get.live', { text: 'hi', format: 'text' });
  // A call that a person tries, and its response, are never saved (T17.W3b).
  keep('call:C:\\work\\shop:get.products', { base: { body: '' }, edited: { body: '{}' } });
  keep('last:C:\\work\\shop:get.products', { run: 1 });
  keep('simulate:C:\\work\\shop', { base: { rate: ['0'] }, edited: { rate: ['0'] } });
  expect(count.result.current).toBe(2);
  keep('settings:C:\\work\\shop', null);
  expect(count.result.current).toBe(1);
});

it('W3a: says which of some drafts are changed, takes them away and puts them back', () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const request = renderHook(() => useKeptDraft<unknown>('request:C:\\work:a'), { wrapper });
  const form = renderHook(() => useKeptDraft<unknown>('form:C:\\work:a'), { wrapper });
  const keys = ['request:C:\\work:a', 'form:C:\\work:a', 'request:C:\\work:b'];
  const changed = renderHook(() => useChangedDrafts(keys), { wrapper });
  const drafts = renderHook(() => useDrafts(), { wrapper });
  expect(changed.result.current.size).toBe(0);
  act(() => {
    request.result.current[1]({ text: 'x' });
    form.result.current[1]({ base: { path: '/a' }, edited: { path: '/a' } });
  });
  expect([...changed.result.current]).toEqual(['request:C:\\work:a']);
  let taken: ReadonlyMap<string, unknown> = new Map();
  act(() => { taken = drafts.result.current.take(keys); });
  expect(request.result.current[0]).toBeNull();
  expect(changed.result.current.size).toBe(0);
  act(() => { drafts.result.current.put(taken); });
  expect(request.result.current[0]).toEqual({ text: 'x' });
  expect(drafts.result.current.read('request:C:\\work:a')).toEqual({ text: 'x' });
  expect(drafts.result.current.read('request:C:\\work:b')).toBeNull();
});
