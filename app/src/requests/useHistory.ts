import { useQueryClient } from '@tanstack/react-query';

import type { GeneratedCode, RunnerHistoryEntry } from '../api/admin-api.gen';
import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import { keys, useAdminQuery } from '../hooks/lb';

/** The requests sent from this backend, newest first. The History place and the list beside Requests both read it. */
export function useHistory(backend: string) {
  const api = useApi();
  const queries = useQueryClient();
  const history = useAdminQuery<RunnerHistoryEntry[]>(backend, '/runner/history');
  const copyCurl = async (entry: RunnerHistoryEntry): Promise<void> => {
    const generated = await adminSend<GeneratedCode>(api, backend, 'POST', '/runner/code', {
      request: entry.request,
      target: 'curl',
    });
    await navigator.clipboard.writeText(generated.code);
  };
  const clear = async (): Promise<void> => {
    await adminSend(api, backend, 'DELETE', '/runner/history');
    await queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/history') });
  };
  return { entries: history.data, error: history.error, copyCurl, clear };
}
