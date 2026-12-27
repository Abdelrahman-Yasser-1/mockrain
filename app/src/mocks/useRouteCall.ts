import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { EndpointDef, Scenario } from '../api/types';
import { same } from '../hooks/draftMerge';
import { errorMessage } from '../lib/errors';
import { changesInPlace } from './activeChange';
import { buildCall, callOf, defaultCall, editCall, noticeOf, type ActAs, type Call } from './call';
import { sentEntry } from './tryIt';
import { useCalls, useKeptCall, useLastCall } from './useCalls';
import { useRequestRules } from './useRequestRules';
import type { RouteLog } from './useRouteLog';

/** A token older than this is made again at the next Send, so a call never fails because the token ran out. */
const FRESH = 5 * 60_000;

/** The call of one route as the person edits it, and Send (T17.W3b). */
export function useRouteCall(backend: string, endpoint: EndpointDef, basePath: string | undefined, log: RouteLog) {
  const api = useApi();
  const client = useQueryClient();
  const rules = useRequestRules(backend, endpoint);
  const example = rules?.example;
  const now = useMemo(() => defaultCall(endpoint, basePath, example), [endpoint, basePath, example]);
  const [kept, setKept] = useKeptCall(backend, endpoint.id);
  const calls = useCalls(backend);
  const call = callOf(kept, now);

  const issue = useCallback(
    async (user: { id: string; username: string }): Promise<ActAs> => {
      const made = await adminSend<{ accessToken: string }>(api, backend, 'POST', `/users/${encodeURIComponent(user.id)}/token`);
      return { userId: user.id, username: user.username, token: made.accessToken, at: Date.now() };
    },
    [api, backend],
  );
  const edit = (patch: Partial<Call>) => { setKept((current) => editCall(current, now, patch)); };

  const run = (test: { name: string; scenario: Scenario } | null) => {
    let after = 0;
    void calls.send(endpoint.id, {
      source: test === null ? 'try' : 'draft',
      ...(test === null ? {} : { name: test.name }),
      make: async () => {
        // A draft names its own response, so only Send depends on the active one.
        if (test === null) await changesInPlace(client, backend, endpoint.id);
        after = await log.mark();
        let current = call;
        if (call.actAs !== null && Date.now() - call.actAs.at > FRESH) {
          const actAs = await issue({ id: call.actAs.userId, username: call.actAs.username }).catch((error: unknown) => {
            throw new Error(`No token was issued: ${errorMessage(error)}`);
          });
          edit({ actAs });
          current = { ...call, actAs };
        }
        if (test === null) return buildCall(current);
        // The engine keeps the response for one request, saved or not, and the token names it.
        const draft = await adminSend<{ token: string; header: string }>(api, backend, 'POST', '/drafts', { endpointId: endpoint.id, scenario: test.scenario, name: test.name });
        return buildCall({ ...current, headers: [...current.headers, { id: 'draft', enabled: true, key: draft.header, value: draft.token, description: '' }] });
      },
      find: async (built, own) => sentEntry(await log.read(after), after, built.request.method, built.path, own),
    });
  };
  return {
    call,
    edit,
    /** Whether the call differs from what the route describes. */
    changed: kept !== null && !same(call, now),
    reset: () => { setKept(null); },
    built: buildCall(call),
    notice: noticeOf(call),
    schema: endpoint.type === 'static' ? endpoint.request?.body : rules?.schema,
    issue,
    last: useLastCall(backend, endpoint.id),
    send: () => { run(null); },
    /** Sends the call and asks for one response of the route, also one that is not saved. */
    test: (name: string, scenario: Scenario) => { run({ name, scenario }); },
    cancel: () => { calls.cancel(endpoint.id); },
  };
}
export type RouteCall = ReturnType<typeof useRouteCall>;
