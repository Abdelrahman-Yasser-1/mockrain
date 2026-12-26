import { useMemo } from 'react';

import { useApi } from '../api/context';
import type { HttpReply, RequestEntry } from '../api/types';
import { useDrafts, useDraftsWhere, useKeptDraft } from '../hooks/useKeptDraft';
import { errorMessage } from '../lib/errors';
import type { CallKept } from './call';
import type { BuiltRequest } from './tryIt';

/** Send on a route, or the test of a response that is not saved. */
export type CallSource = 'try' | 'draft';
type About = Readonly<{
  source: CallSource;
  /** The response that a draft test asks for. */
  name?: string;
}>;
/** What became of a call. `entry` is its record in the engine's log, when there is one. */
export type Outcome =
  | (About & Readonly<{ kind: 'reply'; built: BuiltRequest; reply: HttpReply; entry: RequestEntry | undefined }>)
  | (About & Readonly<{ kind: 'failed'; error: string; built?: BuiltRequest; entry?: RequestEntry | undefined }>)
  | Readonly<{ kind: 'cancelled' }>;
/** The newest call of a route. The outcome before it stays until the new one is there. */
export type LastCall = Readonly<{
  run: number;
  running: boolean;
  outcome: Outcome | null;
  /** The records of the log that Send made, so that they are not listed as the app's. */
  ownIds: readonly number[];
}>;

/**
 * Where a route's call and its last response are kept: in memory, for as long as its tab is open. They are not in
 * `draftKeys`, because nothing saves them, so they never mark a tab as unsaved and closing it does not ask.
 */
export const callKeys = (backend: string, id: string) => ({ call: `call:${backend}:${id}`, last: `last:${backend}:${id}` });
export const useKeptCall = (backend: string, id: string) => useKeptDraft<CallKept>(callKeys(backend, id).call);
export const useLastCall = (backend: string, id: string): LastCall | null => useKeptDraft<LastCall>(callKeys(backend, id).last)[0];
/** Which of these routes have a call that still runs. */
export function useRunningCalls(backend: string, ids: readonly string[]): ReadonlySet<string> {
  const keyOf = (id: string) => callKeys(backend, id).last;
  const running = useDraftsWhere(ids.map(keyOf), (value) => (value as LastCall).running);
  return new Set(ids.filter((id) => running.has(keyOf(id))));
}

export type SendCall = About &
  Readonly<{
    /** Makes the request, with a token when it needs one. A reason it cannot be made is shown as the outcome. */
    make: () => Promise<BuiltRequest>;
    /** Finds the call in the engine's log once it is over. `own` are the entries of the calls before it. */
    find: (built: BuiltRequest, own: readonly number[]) => Promise<RequestEntry | undefined>;
  }>;

let runs = 0;

/**
 * Sends the calls of a backend's routes (T17.W3b). A call belongs to its route and not to the screen, so its response is
 * there when the person comes back to the tab. The newest call of a route wins, and a call whose tab was closed, or that
 * was cancelled, changes nothing when its response comes.
 */
export function useCalls(backend: string) {
  const api = useApi();
  const drafts = useDrafts();
  return useMemo(() => {
    const read = (id: string) => drafts.read(callKeys(backend, id).last) as LastCall | null;
    const write = (id: string, last: LastCall) => { drafts.put(new Map([[callKeys(backend, id).last, last]])); };
    return {
      send: async (id: string, { make, find, ...about }: SendCall): Promise<void> => {
        const run = ++runs;
        const before = read(id);
        write(id, { run, running: true, outcome: before?.outcome ?? null, ownIds: before?.ownIds ?? [] });
        const mine = () => read(id)?.run === run;
        const end = (outcome: Outcome) => {
          const now = read(id);
          if (now?.run === run) write(id, { ...now, running: false, outcome });
        };
        const record = async (built: BuiltRequest) => {
          const entry = await find(built, read(id)?.ownIds ?? []).catch(() => undefined);
          const now = read(id);
          if (entry !== undefined && now !== null && !now.ownIds.includes(entry.id)) write(id, { ...now, ownIds: [...now.ownIds, entry.id] });
          return entry;
        };
        let built: BuiltRequest;
        try {
          built = await make();
        } catch (error) {
          end({ ...about, kind: 'failed', error: errorMessage(error) });
          return;
        }
        if (!mine()) return;
        try {
          const reply = await api.tryIt(backend, built.request);
          end({ ...about, kind: 'reply', built, reply, entry: await record(built) });
        } catch (error) {
          end({ ...about, kind: 'failed', error: errorMessage(error), built, entry: await record(built) });
        }
      },
      /** Stops waiting. The request may have reached the backend already. */
      cancel: (id: string): void => {
        const now = read(id);
        if (now?.running === true) write(id, { ...now, run: ++runs, running: false, outcome: { kind: 'cancelled' } });
      },
    };
  }, [api, backend, drafts]);
}
