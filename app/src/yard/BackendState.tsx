import type { BackendStatus, RunState } from '../api/types';
export const STATE_WORD: Record<RunState, string> = {
  running: 'Running',
  stopped: 'Stopped',
  error: 'Could not start',
  starting: 'Starting',
};
const SHAPE: Record<RunState, string> = { running: '●', stopped: '○', error: '◆', starting: '▲' };
export function BackendState({ state, word = false }: { state: RunState; word?: boolean }) {
  return (
    <span className={`signal-state ${state}`}>
      <span role="img" aria-label={STATE_WORD[state]}>
        {SHAPE[state]}
      </span>
      {word && <span aria-hidden="true"> {STATE_WORD[state]}</span>}
    </span>
  );
}
/** "Running · :8443": the state with the port it runs on, or the one it is set to. */
export function stateLine(backend: BackendStatus): string {
  const port = backendPort(backend);
  return port === null ? STATE_WORD[backend.state] : `${STATE_WORD[backend.state]} · :${String(port)}`;
}
export const backendPort = (backend: BackendStatus) => backend.port ?? backend.configuredPort;
