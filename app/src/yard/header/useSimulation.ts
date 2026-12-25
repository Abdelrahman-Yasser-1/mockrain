import type { BackendStatus } from '../../api/types';
import { useAdminQuery } from '../../hooks/lb';
import type { Simulated } from '../../settings/simulate';

export type NetworkPage = Pick<Simulated, 'network' | 'latency' | 'testMode'>;
export type FaultsPage = Pick<Simulated, 'faults'> & { cors?: unknown };

/**
 * What a running backend simulates, as its two settings pages say it. It asks again every five seconds, so a change from
 * an agent or a teammate shows too. Undefined until both have answered, and while the backend does not run.
 */
export function useSimulation(backend: BackendStatus): Readonly<{ network: NetworkPage; faults: FaultsPage }> | undefined {
  const running = backend.state === 'running';
  const options = { enabled: running, refetchInterval: 5000 };
  const network = useAdminQuery<NetworkPage>(backend.path, '/settings/network', options);
  const faults = useAdminQuery<FaultsPage>(backend.path, '/settings/faults', options);
  return running && network.data !== undefined && faults.data !== undefined ? { network: network.data, faults: faults.data } : undefined;
}
