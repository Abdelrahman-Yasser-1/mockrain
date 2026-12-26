import { useEffect, useState } from 'react';

import { useApi } from '../api/context';
import type { RequestEntry } from '../api/types';
import { createEntryLog } from '../lib/requests';

/** A quiet log shows each request at once. After this many in one step, the rest of the step comes together. */
const AT_ONCE = 20;
const STEP_MS = 100;

/**
 * A backend's live request log. Rust reads the engine's event stream and re-emits each entry; this hook listens
 * first, then subscribes, so the replayed history is not missed.
 */
export function useRequestLog(backend: string) {
  const api = useApi();
  const [entries, setEntries] = useState<readonly RequestEntry[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const offs: (() => void)[] = [];
    const log = createEntryLog();
    let waiting: RequestEntry[] = [];
    let inStep = 0;
    let step: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      log.add(waiting);
      waiting = [];
      setEntries(log.entries);
    };
    const take = (entry: RequestEntry) => {
      waiting.push(entry);
      inStep += 1;
      if (inStep <= AT_ONCE) show();
      step ??= setTimeout(() => {
        step = undefined;
        inStep = 0;
        if (waiting.length > 0) show();
      }, STEP_MS);
    };
    const start = async () => {
      const offRequest = await api.onRequest((event) => {
        if (event.backend === backend && !cancelled) take(event.entry);
      });
      const offState = await api.onEventsState((event) => {
        if (event.backend === backend) setConnected(event.connected);
      });
      offs.push(offRequest, offState);
      if (cancelled) {
        offRequest();
        offState();
        return;
      }
      await api.subscribeRequests(backend);
    };
    start().catch((failure: unknown) => {
      setError(failure instanceof Error ? failure.message : String(failure));
    });
    return () => {
      cancelled = true;
      clearTimeout(step);
      for (const off of offs) off();
      api.unsubscribeRequests(backend).catch(() => undefined);
    };
  }, [api, backend]);

  return { entries, connected, error };
}
