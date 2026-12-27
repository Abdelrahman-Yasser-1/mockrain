import { useApi } from '../api/context';
import type { BackendStatus } from '../api/types';
import { useMe } from './team';

/** Where an app reaches a running backend: its address on this computer, or its path on the team server. */
export function useBackendAddress(): (backend: BackendStatus) => string | null {
  const api = useApi();
  const me = useMe();
  return (backend) => {
    if (backend.state !== 'running') return null;
    if (api.team !== null) return `${me.data?.publicOrigin ?? window.location.origin}/b/${backend.path}`;
    return backend.scheme === null || backend.port === null ? null : `${backend.scheme}://localhost:${String(backend.port)}`;
  };
}
