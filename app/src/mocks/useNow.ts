import { useMemo } from 'react';

import type { EndpointDef, Scenarios } from '../api/types';
import { useKeptDraft } from '../hooks/useKeptDraft';
import { nowGets } from './choices';
import type { RouteLog } from './useRouteLog';

/** What this window chose last: the requests after it count for "after this", and a Fail once is let go when it was sent. */
type Pick = Readonly<{ name: string; after: number; once: boolean }>;

/** What the next request of the app gets from a route, and the choice that was made in this window (T17.W3c). */
export function useNow(backend: string, endpoint: EndpointDef, scenarios: Scenarios | undefined, log: { entries: RouteLog['entries'] }) {
  const [pick, setPick] = useKeptDraft<Pick>(`pick:${backend}:${endpoint.id}`);
  const picked = scenarios?.active[endpoint.id];
  const since = pick !== null && pick.name === picked ? pick.after : 0;
  const entries = useMemo(() => log.entries.filter((entry) => entry.id > since), [log.entries, since]);
  return { picked, now: nowGets(endpoint, picked, entries), pick, setPick };
}
export type Now = ReturnType<typeof useNow>;
