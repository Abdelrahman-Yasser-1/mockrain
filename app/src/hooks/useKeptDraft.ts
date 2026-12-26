import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useSyncExternalStore, type SetStateAction } from 'react';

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

/** What is kept but never saved: the message box of a live route, the call a person tries, its last response, which response was chosen or shows, and what was cleared from Traffic. */
const NEVER_SAVED = new Set(['connect', 'call', 'last', 'pick', 'shown', 'cleared']);
/** How many drafts of a backend wait to be saved. */
export function useDraftCount(backend: string): number {
  const store = storeOf(useQueryClient());
  const read = () =>
    [...store.values].filter(([key, value]) => {
      const [kind, rest] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
      return !NEVER_SAVED.has(kind) && (rest === backend || rest.startsWith(`${backend}:`)) && changed(value);
    }).length;
  return useSyncExternalStore(useSubscribe(store), read);
}

/** Which of these keys hold a value that passes a test. */
export function useDraftsWhere(keys: readonly string[], test: (value: unknown) => boolean): ReadonlySet<string> {
  const store = storeOf(useQueryClient());
  // A snapshot has to be the same value while nothing changed, so it is one string.
  const found = useSyncExternalStore(useSubscribe(store), () => JSON.stringify(keys.filter((key) => store.values.has(key) && test(store.values.get(key)))));
  return useMemo(() => new Set(JSON.parse(found) as string[]), [found]);
}
/** Which of these drafts hold edits that wait to be saved, by their keys. */
export const useChangedDrafts = (keys: readonly string[]): ReadonlySet<string> => useDraftsWhere(keys, changed);

export type Drafts = Readonly<{
  /** What is kept under a key, or null. */
  read: (key: string) => unknown;
  /** Forgets the drafts with these keys, and returns them for `put`. */
  take: (keys: readonly string[]) => ReadonlyMap<string, unknown>;
  put: (drafts: ReadonlyMap<string, unknown>) => void;
}>;
/** The kept drafts from outside their editor: to save them, drop them, or bring them back with Undo (T17.W3a). */
export function useDrafts(): Drafts {
  const store = storeOf(useQueryClient());
  return useMemo(() => {
    const tell = () => {
      for (const listener of store.listeners) listener();
    };
    return {
      read: (key) => store.values.get(key) ?? null,
      take: (keys) => {
        const taken = new Map(keys.filter((key) => store.values.has(key)).map((key) => [key, store.values.get(key)]));
        for (const key of taken.keys()) store.values.delete(key);
        if (taken.size > 0) tell();
        return taken;
      },
      put: (drafts) => {
        for (const [key, value] of drafts) store.values.set(key, value);
        if (drafts.size > 0) tell();
      },
    };
  }, [store]);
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
