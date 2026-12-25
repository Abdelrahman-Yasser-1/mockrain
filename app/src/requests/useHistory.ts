import { useQueryClient } from '@tanstack/react-query';

import type { GeneratedCode, RunnerHistoryEntry } from '../api/admin-api.gen';
import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import { keys, useAdminQuery } from '../hooks/lb';

/**
 * The sends of Requests. The engine keeps those from a route and draft tests in the same history (T17.N5); the History
 * place shows them from T17.W4 on.
 */
export const HISTORY_ROUTE = '/runner/history?source=request';

/** The requests sent from this backend, newest first. The History place and the list beside Requests both read it. */
export function useHistory(backend: string) {
  const api = useApi();
  const queries = useQueryClient();
  const history = useAdminQuery<RunnerHistoryEntry[]>(backend, HISTORY_ROUTE);
  const copyCurl = async (entry: RunnerHistoryEntry): Promise<void> => {
    const generated = await adminSend<GeneratedCode>(api, backend, 'POST', '/runner/code', {
      request: entry.request,
      target: 'curl',
    });
    await navigator.clipboard.writeText(generated.code);
  };
  const clear = async (): Promise<void> => {
    await adminSend(api, backend, 'DELETE', HISTORY_ROUTE);
    await queries.invalidateQueries({ queryKey: keys.admin(backend, HISTORY_ROUTE) });
  };
  return { entries: history.data, error: history.error, copyCurl, clear };
}
