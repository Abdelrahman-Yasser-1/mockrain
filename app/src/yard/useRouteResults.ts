import { atLeast, type Role } from '../api/team';
import type { BackendStatus, Definition } from '../api/types';
import type { FoundRoutes } from '../commands/findRoutes';
import { useAdminQuery } from '../hooks/lb';
import { kindOf } from '../mocks/kinds';
import type { RouteAsk } from './useNavigation';

const always = () => true;

/**
 * The routes of the backend that places open on, for Quick open (T17.W5): each one opens with Enter, "Send GET /products"
 * calls it (T17.W3b), and New route makes one. Without a backend there is none of it.
 */
export function useRouteResults(backend: BackendStatus | undefined, role: Role, open: boolean, ask: (what: RouteAsk) => void): FoundRoutes | undefined {
  const running = backend?.state === 'running';
  const definition = useAdminQuery<Definition>(backend?.path ?? '', '/definition', { enabled: open && running });
  if (!open || backend === undefined) return undefined;
  const endpoints = running ? (definition.data?.endpoints ?? []) : [];
  const canWrite = atLeast(role, 'editor');
  return {
    name: backend.name,
    routes: endpoints.map(({ id, method, path, summary }) => ({
      id: `route:${id}`,
      method,
      path,
      title: `${method} ${path}`,
      group: 'Routes',
      ...(summary === undefined ? {} : { summary }),
      when: always,
      run: () => { ask({ do: 'open', id }); },
    })),
    sends: endpoints
      .filter((endpoint) => kindOf(endpoint) === null)
      .map((endpoint) => ({
        id: `send:${endpoint.id}`,
        title: `Send ${endpoint.method} ${endpoint.path}`,
        group: 'Routes',
        summary: endpoint.summary ?? 'Opens the route and shows its response',
        when: always,
        run: () => { ask({ do: 'send', id: endpoint.id }); },
      })),
    newRoute: {
      id: 'routes:new',
      title: 'New route',
      group: 'Routes',
      when: () => running && canWrite,
      disabledReason: canWrite ? `Start ${backend.name} first` : 'Only an editor of this backend can add routes',
      run: () => { ask({ do: 'new' }); },
    },
  };
}
