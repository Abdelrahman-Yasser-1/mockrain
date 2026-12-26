import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import { adminGet, adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { BackendStatus } from '../api/types';
import { useToast } from '../components';
import { keys, useAdminQuery } from '../hooks/lb';
import { errorMessage } from '../lib/errors';
import type { Simulated } from '../settings/simulate';
import { undone, type SimulationChange, type SimulationNow } from './changes';

export type NetworkPage = Pick<Simulated, 'network' | 'latency' | 'testMode'>;
export type FaultsPage = Pick<Simulated, 'faults'> & { cors?: unknown };

const NETWORK = '/settings/network';
const FAULTS = '/settings/faults';

/**
 * What a running backend simulates, as its two settings pages say it: the one source of Simulate, the pill in the header
 * and the status bar. It asks again every five seconds, so a change from an agent or a teammate shows too. Undefined until
 * both have answered, and while the backend does not run.
 */
export function useSimulation(backend: BackendStatus): SimulationNow | undefined {
  const running = backend.state === 'running';
  const options = { enabled: running, refetchInterval: 5000 };
  const network = useAdminQuery<NetworkPage>(backend.path, NETWORK, options);
  const faults = useAdminQuery<FaultsPage>(backend.path, FAULTS, options);
  return running && network.data !== undefined && faults.data !== undefined ? { network: network.data, faults: faults.data } : undefined;
}

/** What the engine takes for the network page. It keeps who may call the backend when a write leaves it out. */
const written = ({ network, latency, testMode }: NetworkPage): NetworkPage => ({
  ...(network === undefined ? {} : { network }),
  ...(latency === undefined ? {} : { latency }),
  ...(testMode === undefined ? {} : { testMode }),
});
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Change = Readonly<{ update: SimulationChange; /** What the notice says, or nothing for a step back. */ says?: string }>;

/**
 * Changes what is simulated at once, and says so with an Undo. The changes of one backend go one after another, and each
 * starts from the settings as they are then: a write replaces a whole page, so an old copy would take back what somebody
 * else changed. The promise says whether the change was saved.
 */
export function useSimulationChange(backend: BackendStatus) {
  const api = useApi();
  const queries = useQueryClient();
  const { addToast, dismissToast } = useToast();
  const { path } = backend;
  const notice = useRef<number | null>(null);
  const say = (toast: Parameters<typeof addToast>[0]) => {
    // Only the last change can be undone from here, so its notice takes the place of the one before.
    if (notice.current !== null) dismissToast(notice.current);
    notice.current = addToast(toast);
  };
  const change = useMutation({
    scope: { id: `simulate:${path}` },
    mutationFn: async ({ update, says }: Change) => {
      const [network, faults] = await Promise.all([adminGet<NetworkPage>(api, path, NETWORK), adminGet<FaultsPage>(api, path, FAULTS)]);
      const before: SimulationNow = { network, faults };
      const after = update(before);
      // A question that was asked before the write would bring the old answer back.
      const keep = async (route: string, value: unknown) => {
        await adminSend(api, path, 'PUT', route, route === NETWORK ? written(value as NetworkPage) : value);
        await queries.cancelQueries({ queryKey: keys.admin(path, route) });
        queries.setQueryData(keys.admin(path, route), value);
      };
      if (!same(before.network, after.network)) await keep(NETWORK, after.network);
      if (!same(before.faults, after.faults)) await keep(FAULTS, after.faults);
      return { before, after, says };
    },
    onSuccess: ({ before, after, says }) => {
      if (says === undefined) return;
      say({ message: says, undo: { label: 'Undo', onClick: () => { change.mutate({ update: undone(before, after) }); } } });
    },
    onError: (error) => { say({ message: errorMessage(error), tone: 'error' }); },
    onSettled: () => queries.invalidateQueries({ queryKey: keys.of(path) }),
  });
  return {
    pending: change.isPending,
    change: (update: SimulationChange, says: string): Promise<boolean> => change.mutateAsync({ update, says }).then(() => true, () => false),
  };
}
