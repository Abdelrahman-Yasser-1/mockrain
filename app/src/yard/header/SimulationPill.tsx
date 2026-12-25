import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { adminSend } from '../../api/client';
import { useApi } from '../../api/context';
import type { BackendStatus } from '../../api/types';
import { Popover, useToast } from '../../components';
import { keys } from '../../hooks/lb';
import { errorMessage } from '../../lib/errors';
import { simulationOf } from '../../settings/simulate';
import { Icon } from '../Icon';
import { STATE_PILL_ID } from './StatePill';
import { useSimulation, type FaultsPage, type NetworkPage } from './useSimulation';

export type SimulationPillProps = Readonly<{
  backend: BackendStatus;
  /** Only an admin can turn the simulation off. */
  canManage: boolean;
  /** Opens the Simulate place. */
  onOpen: () => void;
}>;

/**
 * The second pill of the header (S3, X5): there while a running backend simulates anything, on every place, and it cannot
 * be hidden. It opens what is simulated, with Open Simulate and Turn off. Turn off keeps test mode and CORS, and its
 * notice offers Undo.
 */
export function SimulationPill({ backend, canManage, onOpen }: SimulationPillProps) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const now = useSimulation(backend);
  const write = async (network: NetworkPage, faults: FaultsPage) => {
    await adminSend(api, backend.path, 'PUT', '/settings/network', network);
    await adminSend(api, backend.path, 'PUT', '/settings/faults', faults);
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.of(backend.path) });
  const report = (error: unknown) => {
    addToast({ message: errorMessage(error), tone: 'error' });
  };
  const turnOff = useMutation({
    mutationFn: async (before: { network: NetworkPage; faults: FaultsPage }) => {
      await write(before.network.testMode === true ? { testMode: true } : {}, before.faults.cors === undefined ? {} : { cors: before.faults.cors });
      return before;
    },
    onSuccess: (before) => {
      addToast({
        message: `Simulation is off. ${backend.name} answers normally.`,
        undo: {
          label: 'Undo',
          onClick: () => {
            void write(before.network, before.faults).then(refresh).catch(report);
          },
        },
      });
    },
    onError: report,
    onSettled: refresh,
  });
  const parts = now === undefined ? [] : simulationOf({ ...now.network, ...now.faults });
  if (now === undefined || parts.length === 0) return null;
  const words = parts.length === 1 ? `Simulating: ${parts.join('')}` : `Simulating ${String(parts.length)} things`;
  const name = parts.length === 1 ? words : `${words}: ${parts.join(' · ')}`;
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="yard-pill simulating"
        aria-label={name}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={name}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <Icon name="bolt" />
        <span className="yard-simulating-words">{words}</span>
        <span className="yard-simulating-count" aria-hidden="true">
          {parts.length}
        </span>
      </button>
      <Popover
        open={open}
        anchorRef={anchor}
        label="Simulation"
        onClose={() => {
          setOpen(false);
        }}
      >
        <div className="yard-simulating-panel">
          <strong>Simulating now</strong>
          <ul>
            {parts.map((part) => (
              <li key={part}>{part}</li>
            ))}
          </ul>
          <p>
            {now.network.testMode === true
              ? 'Test mode is on, so a request gets these only when it asks for them.'
              : 'Every request from your app is affected.'}
          </p>
          <div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpen();
              }}
            >
              Open Simulate
            </button>
            {canManage && (
              <button
                type="button"
                disabled={turnOff.isPending}
                onClick={() => {
                  // The pill leaves with its panel, so the focus goes to the pill beside it.
                  document.getElementById(STATE_PILL_ID)?.focus();
                  setOpen(false);
                  turnOff.mutate(now);
                }}
              >
                Turn off
              </button>
            )}
          </div>
        </div>
      </Popover>
    </>
  );
}
