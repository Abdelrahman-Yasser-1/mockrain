import type { BackendStatus } from '../../api/types';
import { commandMenu, type Menus } from '../../commands/commandMenu';
import { BackendState, stateLine } from '../BackendState';
import { WindowMenu } from '../WindowMenu';
import { Glyph } from '../../ui/Glyph';

/**
 * The name of the backend in use, which opens the list of all of them (UX-1): choosing one keeps the place. Under them
 * are the Workspace and the ways to one more backend. Where no backend is open it says "All backends".
 */
export function BackendMenu({ backend, backends, menus }: Readonly<{ backend?: BackendStatus; backends: readonly BackendStatus[]; menus: Menus }>) {
  const name = backend?.name ?? 'All backends';
  return (
    <WindowMenu
      label="Backends"
      buttonLabel={backend === undefined ? name : `Switch backend: ${name}`}
      className="yard-name"
      title={name}
      items={commandMenu(menus, [
        ...backends.map((item) => ({
          id: `open:${item.path}`,
          label: item.name,
          detail: stateLine(item),
          icon: <BackendState backend={item} />,
          current: item.path === backend?.path,
        })),
        ...(backends.length > 0 ? [{ id: 'line-backends', separator: true as const }] : []),
        { id: 'go:home' },
        { id: 'backend:new' },
        { id: 'backend:open-folder' },
        { id: 'backend:import', label: 'Import…' },
        { id: 'line-all', separator: true },
        { id: 'backend:stop-all' },
      ])}
    >
      <strong>{name}</strong>
      <span className="yard-caret" aria-hidden="true">
        <Glyph name="down" />
      </span>
    </WindowMenu>
  );
}
