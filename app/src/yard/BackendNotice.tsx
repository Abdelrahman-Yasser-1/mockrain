import type { BackendStatus } from '../api/types';
import { UsePort } from './UsePort';

/** What is wrong with a backend that does not run, with Start or the fix, above each of its places (X3). */
export function BackendNotice({ backend, canManage, busy, onStart, onChangePort }: Readonly<{
  backend: BackendStatus;
  canManage: boolean;
  busy: boolean;
  onStart: () => void;
  onChangePort: () => void;
}>) {
  if (backend.state === 'running') return null;
  return (
    <div className={`signal-notice ${backend.state}`} role={backend.state === 'error' ? 'alert' : 'status'} aria-label="Backend status">
      {backend.state === 'stopped' ? (
        <>
          <p>
            {backend.name} is stopped. Start it to see and edit its routes, data and settings.
          </p>
          <button type="button" disabled={!canManage || busy} onClick={onStart}>
            Start {backend.name}
          </button>
        </>
      ) : backend.state === 'error' ? (
        <>
          <p>
            {backend.crashed === true ? <strong>{backend.name} ran, and then stopped by itself. </strong> : null}
            {backend.error ?? (backend.crashed === true ? null : `${backend.name} could not start.`)}
          </p>
          <UsePort backend={backend} disabled={!canManage} />
          {backend.crashed === true ? (
            <button type="button" disabled={!canManage || busy} onClick={onStart}>
              Start again
            </button>
          ) : null}
          {canManage ? (
            <button type="button" onClick={onChangePort}>
              Change port
            </button>
          ) : null}
        </>
      ) : (
        <p>Starting {backend.name}…</p>
      )}
    </div>
  );
}
