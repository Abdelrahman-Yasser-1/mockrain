import { useApi } from '../api/context';
import type { BackendStatus } from '../api/types';
import { revealTitle } from '../commands/registry';
import type { MenuItem } from '../components/ContextMenu';
import { useMe } from '../hooks/team';
import { useEngineActions } from '../hooks/useEngineActions';
import type { Place } from './signalStore';

export type BackendMenuOptions = Readonly<{
  canManage: (path: string) => boolean;
  onOpen: (path: string, place?: Place) => void;
  /** Opens Share a link for a backend on this computer (T17.I3). */
  onShare?: (backend: BackendStatus) => void;
  /** Opens Connect for a backend. The row has a button for it too, once the backend answered a request. */
  onConnect?: (backend: BackendStatus) => void;
  onForget: (backend: BackendStatus) => void;
  /** Says what came of an action, such as where the export was saved. */
  onDone: (message: string) => void;
  onError: (error: unknown) => void;
}>;

/** Where an app reaches a running backend: its address on this computer, or its path on the team server. */
export function useBackendAddress(): (backend: BackendStatus) => string | null {
  const api = useApi();
  const me = useMe();
  return (backend) => {
    if (backend.state !== 'running') return null;
    if (api.team !== null) return `${me.data?.publicOrigin ?? window.location.origin}/b/${backend.path}`;
    return backend.scheme === null || backend.port === null ? null : `${backend.scheme}://localhost:${String(backend.port)}`;
  };
}

/** A folder as the menu has room for it: whole when it is short, else its last two names. */
const folderEnd = (path: string): string => (path.length <= 32 ? path : `…/${path.split(/[\\/]/).filter(Boolean).slice(-2).join('/')}`);

/**
 * What a person can do with one backend besides opening and starting it and its next step, which its row in the
 * Workspace has buttons for. An entry that has to wait stays in the menu and says why.
 */
export function useBackendMenu({ canManage, onOpen, onShare, onConnect, onForget, onDone, onError }: BackendMenuOptions): (backend: BackendStatus) => readonly MenuItem[] {
  const api = useApi();
  const engine = useEngineActions();
  const addressOf = useBackendAddress();
  const desktop = api.capabilities.mode === 'desktop';
  const save = async (path: string) => {
    const saved = await api.exportSnapshot(path);
    if (saved !== null) onDone(`Saved to ${saved}.`);
  };
  const restart = async (path: string) => {
    await engine.mutateAsync({ kind: 'stop', paths: [path] });
    await engine.mutateAsync({ kind: 'start', paths: [path] });
  };
  return (backend) => {
    const blocked = !canManage(backend.path)
      ? 'An admin role is required'
      : engine.isPending
        ? 'Wait for the last action to finish'
        : undefined;
    const waits = backend.state === 'running' ? undefined : backend.state === 'starting' ? 'Wait until it has started' : 'Start the backend first';
    const address = addressOf(backend);
    return [
      ...(onConnect ? [{ id: 'connect', label: 'Connect your app', onSelect: () => { onConnect(backend); } }] : []),
      { id: 'traffic', label: 'Traffic', onSelect: () => { onOpen(backend.path, 'traffic'); } },
      ...(canManage(backend.path)
        ? [{ id: 'settings', label: 'Settings', onSelect: () => { onOpen(backend.path, 'settings'); } }]
        : []),
      {
        id: 'restart',
        label: 'Restart',
        disabledReason: blocked ?? waits,
        onSelect: () => { restart(backend.path).catch(onError); },
      },
      { id: 'about-address', separator: true },
      ...(api.team === null && onShare
        ? [{ id: 'share', label: 'Share a link…', disabledReason: waits, onSelect: () => { onShare(backend); } }]
        : []),
      {
        id: 'copy',
        label: 'Copy base URL',
        disabledReason: address === null ? (waits ?? 'Start the backend first') : undefined,
        onSelect: () => { if (address !== null) navigator.clipboard.writeText(address).catch(onError); },
      },
      { id: 'about-list', separator: true },
      ...(desktop
        ? [{ id: 'reveal', label: revealTitle(), onSelect: () => { api.reveal(backend.path, 'folder').catch(onError); } }]
        : []),
      { id: 'copy-folder', label: desktop ? 'Copy folder path' : 'Copy folder name', detail: folderEnd(backend.path), onSelect: () => { navigator.clipboard.writeText(backend.path).catch(onError); } },
      {
        id: 'export',
        label: 'Export backend archive (.zip)',
        // The desktop app reads the folder itself. A server asks the engine of the backend, which has to run.
        disabledReason: canManage(backend.path) ? (desktop ? undefined : waits) : 'An admin role is required',
        onSelect: () => { save(backend.path).catch(onError); },
      },
      { id: 'remove', label: 'Remove from list', disabledReason: blocked, onSelect: () => { onForget(backend); } },
    ];
  };
}
