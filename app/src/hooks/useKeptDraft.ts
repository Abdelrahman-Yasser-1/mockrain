import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore, type SetStateAction } from 'react';

import { same } from './draftMerge';

type Store = { values: Map<string, unknown>; listeners: Set<() => void> };
/** One store per window (each has its own query client), in memory only: a draft can hold a token or a password. */
const stores = new WeakMap<QueryClient, Store>();

function storeOf(client: QueryClient): Store {
  const existing = stores.get(client);
  if (existing) return existing;
  const made: Store = { values: new Map(), listeners: new Set() };
  stores.set(client, made);
  return made;
}

/**
 * Drops every kept draft for this window (T17.S8). The window's query client is a singleton, so a draft can hold a
 * token, a password or a request body past a sign-out: WebGate calls this when a session ends and when a new one
 * begins, so one account's unsaved work never reaches the next.
 */
export function clearDrafts(client: QueryClient): void {
  const store = stores.get(client);
  if (store === undefined || store.values.size === 0) return;
  store.values.clear();
  for (const listener of store.listeners) listener();
}

function useSubscribe(store: Store) {
  return useCallback(
    (listener: () => void) => {
      store.listeners.add(listener);
      return () => {
        store.listeners.delete(listener);
      };
    },
    [store],
  );
}

/** Whether a kept value still differs from what it started from. A person can put an edit back by hand. */
const changed = (value: unknown): boolean =>
  !(typeof value === 'object' && value !== null && 'base' in value && 'edited' in value && same(value.base, value.edited));

/** How many drafts of a backend wait to be saved. The message box of a live route is not one: nothing saves it. */
export function useDraftCount(backend: string): number {
  const store = storeOf(useQueryClient());
  const read = () =>
    [...store.values].filter(([key, value]) => {
      const [kind, rest] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
      return kind !== 'connect' && (rest === backend || rest.startsWith(`${backend}:`)) && changed(value);
    }).length;
  return useSyncExternalStore(useSubscribe(store), read);
}

/**
 * `useState` for unsaved edits (T17.S8): the value outlives the screen, so opening another tab, route or place and
 * coming back finds the edits, still marked unsaved. `null` means no edits, and forgets the draft. `key` names what is
 * edited and must include the backend.
 */
export function useKeptDraft<T>(key: string): readonly [T | null, (next: SetStateAction<T | null>) => void] {
  const store = storeOf(useQueryClient());
  const subscribe = useSubscribe(store);
  const read = useCallback(() => (store.values.get(key) ?? null) as T | null, [store, key]);
  const value = useSyncExternalStore(subscribe, read);
  const set = useCallback(
    (next: SetStateAction<T | null>) => {
      const result = typeof next === 'function' ? (next as (previous: T | null) => T | null)(read()) : next;
      if (result === null) store.values.delete(key);
      else store.values.set(key, result);
      for (const listener of store.listeners) listener();
    },
    [store, key, read],
  );
  return [value, set];
}
