import type { BackendStatus } from '../../api/types';
import { commandMenu, type Menus } from '../../commands/commandMenu';
import { BackendState, STATE_WORD, stateLine } from '../BackendState';
import { WindowMenu } from '../WindowMenu';

/** Where the focus goes when the pill beside this one leaves. */
export const STATE_PILL_ID = 'yard-state';

/** The state of the backend in use, with a shape and a word of its own. It opens what a person can do about it. */
export function StatePill({ backend, menus }: Readonly<{ backend: BackendStatus; menus: Menus }>) {
  const words = backend.state === 'running' ? stateLine(backend) : STATE_WORD[backend.state];
  return (
    <WindowMenu
      id={STATE_PILL_ID}
      label={`${backend.name}: actions`}
      buttonLabel={`State: ${words}`}
      className={`yard-pill ${backend.state}`}
      title={stateLine(backend)}
      items={commandMenu(menus, [
        { id: 'backend:start-stop', label: backend.state === 'running' ? 'Stop' : 'Start' },
        { id: 'backend:restart', label: 'Restart' },
        { id: 'backend:change-port' },
        { id: 'line-address', separator: true },
        { id: 'backend:copy-address' },
        { id: 'docs', label: 'API documentation' },
      ])}
    >
      <BackendState state={backend.state} />
      <span className="yard-pill-words">{words}</span>
    </WindowMenu>
  );
}
