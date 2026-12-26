import type { BackendStatus, Definition } from '../api/types';
import type { Command } from '../commands/registry';
import { useAdminQuery } from '../hooks/lb';
import { kindOf } from '../mocks/kinds';

/** "Send GET /products" for each route of the open backend that Send can call. Quick open finds them by their words (T17.W3b). */
export function useSendResults(backend: BackendStatus | undefined, open: boolean, send: (id: string) => void): readonly Command[] {
  const on = open && backend?.state === 'running';
  const definition = useAdminQuery<Definition>(backend?.path ?? '', '/definition', { enabled: on });
  if (!on) return [];
  return (definition.data?.endpoints ?? [])
    .filter((endpoint) => kindOf(endpoint) === null)
    .map((endpoint) => ({
      id: `send:${endpoint.id}`,
      title: `Send ${endpoint.method} ${endpoint.path}`,
      group: 'Routes',
      summary: endpoint.summary ?? 'Opens the route and shows its response',
      when: () => true,
      run: () => { send(endpoint.id); },
    }));
}
