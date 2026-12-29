import { useRef, useState } from 'react';

import type { BackendStatus } from '../../api/types';
import { Popover } from '../../components';
import { simulationOf } from '../../settings/simulate';
import { allOff, withDelay } from '../../simulate/changes';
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

export function SimulationPill({ backend, canManage, onOpen }: SimulationPillProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const now = useSimulation(backend);
  const { change, pending } = useSimulationChange(backend);
  const parts = now === undefined ? [] : simulationOf({ ...now.network, ...now.faults });
  if (now === undefined) return null;
  const words =
    parts.length === 1
      ? `Simulating: ${parts.join('')}`
      : `Simulating ${String(parts.length)} things`;
  const active = parts.length > 0;
  const summary = parts
    .map((part) =>
      part.replace(/ ms delay$/, ' ms').replace(/% (server )?errors \(\d+\)$/, '% fail'),
    )
    .join(', ');
  const name = !active ? 'Normal' : parts.length === 1 ? words : `${words}: ${parts.join(' · ')}`;
  const reset = () => {
    document.getElementById(STATE_PILL_ID)?.focus();
    setOpen(false);
    void change(allOff, `Simulation is off. ${backend.name} answers normally.`);
  };
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={active ? 'yard-pill simulating' : 'yard-pill'}
        aria-label={name}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={name}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <Icon name="sliders" />
        <span className="yard-simulating-words">{summary || 'Normal'}</span>
      </button>
      {canManage && active && (
        <button type="button" className="primary yard-reset" aria-hidden={open} disabled={pending || open} onClick={reset}>
          Back to normal
        </button>
      )}
      <Popover
        open={open}
        anchorRef={anchor}
        label="Simulation"
        onClose={() => {
          setOpen(false);
        }}
      >
        <div className="yard-simulating-panel">
          {canManage && (
            <div>
              {[250, 500, 1500, 3000].map((ms) => (
                <button
                  key={ms}
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setOpen(false);
                    void change(withDelay({ fixedMs: ms }), `Delay set to ${String(ms)} ms.`);
                  }}
                >
                  {ms} ms
                </button>
              ))}
            </div>
          )}
          {active && (
            <>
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
            </>
          )}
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
            {canManage && active && (
              <button type="button" disabled={pending} onClick={reset}>
                Back to normal
              </button>
            )}
          </div>
        </div>
      </Popover>
    </>
  );
}
