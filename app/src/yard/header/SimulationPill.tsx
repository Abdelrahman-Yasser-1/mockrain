import { useRef, useState } from 'react';

import type { BackendStatus } from '../../api/types';
import { Popover } from '../../components';
import { simulationOf } from '../../settings/simulate';
import { allOff } from '../../simulate/changes';
import { useSimulation, useSimulationChange } from '../../simulate/useSimulation';
import { Icon } from '../Icon';
import { STATE_PILL_ID } from './StatePill';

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
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const now = useSimulation(backend);
  const { change, pending } = useSimulationChange(backend);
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
                disabled={pending}
                onClick={() => {
                  // The pill leaves with its panel, so the focus goes to the pill beside it.
                  document.getElementById(STATE_PILL_ID)?.focus();
                  setOpen(false);
                  void change(allOff, `Simulation is off. ${backend.name} answers normally.`);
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
