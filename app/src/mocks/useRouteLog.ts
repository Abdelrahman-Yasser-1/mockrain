import { useCallback, useEffect, useRef, useState } from 'react';

import { adminGet } from '../api/client';
import { useApi } from '../api/context';
import type { EndpointDef, RequestEntry } from '../api/types';
import { errorMessage } from '../lib/errors';
import { forRoute } from './tryIt';

/** How often the new requests are read, in milliseconds. */
const EVERY = 4000;
const NOTHING: readonly RequestEntry[] = [];

/** The requests to one route in the engine's log, which has the last 500 of the backend. `polls` reads the new ones. */
export function useRouteLog(backend: string, endpoint: EndpointDef, basePath: string | undefined, polls = true) {
  const api = useApi();
  const [entries, setEntries] = useState(NOTHING);
  const [error, setError] = useState<string | null>(null);
  /** The newest id that was read, so each read asks only for what is new. */
  const newest = useRef(0);
  const read = useCallback(
    async (after: number): Promise<RequestEntry[]> => {
      const fresh = await adminGet<RequestEntry[]>(api, backend, `/requests?after=${String(after)}`);
      for (const entry of fresh) newest.current = Math.max(newest.current, entry.id);
      const mine = fresh.filter(forRoute(endpoint, basePath));
      if (mine.length > 0)
        setEntries((current) => {
          const known = new Set(current.map((entry) => entry.id));
          return [...current, ...mine.filter((entry) => !known.has(entry.id))].slice(-100);
        });
      setError(null);
      return fresh;
    },
    [api, backend, endpoint, basePath],
  );
  useEffect(() => {
    if (!polls) return undefined;
    let stopped = false;
    const tick = () => {
      read(newest.current).catch((failure: unknown) => {
        if (!stopped) setError(errorMessage(failure));
      });
    };
    tick();
    const timer = setInterval(tick, EVERY);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [read, polls]);
  /** The id of the last request so far. What comes after it belongs to a call that starts now. */
  const mark = useCallback(async (): Promise<number> => {
    await read(newest.current).catch(() => undefined);
    return newest.current;
  }, [read]);
  return { entries, error, read, mark };
}
export type RouteLog = ReturnType<typeof useRouteLog>;
