import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import type { RunnerHistoryRow } from '../api/admin-api.gen';
import { keys, useAdminQuery } from '../hooks/lb';

/** Every request a person sends from this app: from Requests, from a route and as a test of a draft (T17.N5). */
export const EVERY_SEND = '/runner/history';

/** Reads the history again, also the part of it that Requests shows. */
export const refreshHistory = (queries: QueryClient, backend: string): Promise<void> =>
  queries.invalidateQueries({ queryKey: keys.of(backend), predicate: ({ queryKey }) => queryKey.some((part) => typeof part === 'string' && part.startsWith(EVERY_SEND)) });

/** A send is in the log a moment before it is in the history. */
const SOON = 400;
/** The history can be some megabytes, so a busy app does not make it load all the time. */
const SELDOM = 5000;

/**
 * The history, read again after a call arrives, because the log does not say which calls were sent from here. `newest`
 * is anything that changes when one does.
 */
export function useEverySend(backend: string, newest: string | undefined) {
  const queries = useQueryClient();
  const history = useAdminQuery<RunnerHistoryRow[]>(backend, EVERY_SEND);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(0);
  const refresh = useCallback(() => refreshHistory(queries, backend), [queries, backend]);
  useEffect(() => {
    if (newest === undefined || timer.current !== null) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      last.current = Date.now();
      void refresh();
    }, Math.max(SOON, last.current + SELDOM - Date.now()));
  }, [newest, refresh]);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    },
    [refresh],
  );
  return { rows: history.data, error: history.error, refresh };
}
