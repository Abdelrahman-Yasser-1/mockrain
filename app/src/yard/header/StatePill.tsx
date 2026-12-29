import type { BackendStatus } from '../../api/types';
import { commandMenu, type Menus } from '../../commands/commandMenu';
import { BackendState, stateLine, stateWord } from '../BackendState';
import { WindowMenu } from '../WindowMenu';

/** Where the focus goes when the pill beside this one leaves. */
export const STATE_PILL_ID = 'yard-state';

/**
 * The state of the backend in use, with a shape and a word of its own. It opens what a person can do about it. While
 * there is no connection, nobody knows the state, so it does not go on to say Running.
 */
export function StatePill({ backend, lost = false, menus }: Readonly<{ backend: BackendStatus; lost?: boolean; menus: Menus }>) {
  const words = lost ? 'State unknown' : backend.state === 'running' ? stateLine(backend) : stateWord(backend);
  return (
    <WindowMenu
      id={STATE_PILL_ID}
      label={`${backend.name}: actions`}
      buttonLabel={`State: ${words}`}
      className={`yard-pill ${lost ? 'stopped' : backend.state}`}
      title={lost ? words : stateLine(backend)}
      items={commandMenu(menus, [
        { id: 'backend:start-stop', label: backend.state === 'running' ? 'Stop' : 'Start' },
        { id: 'backend:restart', label: 'Restart' },
        { id: 'backend:change-port' },
        { id: 'line-address', separator: true },
        { id: 'backend:copy-address' },
        { id: 'docs', label: 'API documentation' },
      ])}
    >
      {lost ? <span className="signal-state stopped" aria-hidden="true">○</span> : <BackendState backend={backend} />}
      <span className="yard-pill-words">{lost ? words : stateWord(backend)}</span>
    </WindowMenu>
  );
}
