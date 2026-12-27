import type { BackendStatus, RunState } from '../api/types';
const STATE_WORD: Record<RunState, string> = {
  running: 'Running',
  stopped: 'Stopped',
  error: 'Could not start',
  starting: 'Starting',
};
type Shown = Pick<BackendStatus, 'state' | 'crashed'>;
/** The state in words. A backend that ran and then stopped by itself did start, so it does not say that it could not. */
export const stateWord = ({ state, crashed }: Shown): string => (state === 'error' && crashed === true ? 'Stopped by itself' : STATE_WORD[state]);
const SHAPE: Record<RunState, string> = { running: '●', stopped: '○', error: '◆', starting: '▲' };
export function BackendState({ backend, word = false }: Readonly<{ backend: Shown; word?: boolean }>) {
  const { state } = backend;
  return (
    <span className={`signal-state ${state}`}>
      <span role="img" aria-label={stateWord(backend)}>
        {SHAPE[state]}
      </span>
      {word && <span aria-hidden="true"> {stateWord(backend)}</span>}
    </span>
  );
}
/** "Running · :8443": the state with the port it runs on, or the one it is set to. */
export function stateLine(backend: BackendStatus): string {
  const port = backendPort(backend);
  return port === null ? stateWord(backend) : `${stateWord(backend)} · :${String(port)}`;
}
/** Port 0 is a backend of a team server: it has a path there and no port of its own (T17.W9). */
export const backendPort = (backend: BackendStatus) => (backend.port === 0 ? null : (backend.port ?? backend.configuredPort));
