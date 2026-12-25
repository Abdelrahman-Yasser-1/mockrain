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
  onForget: (backend: BackendStatus) => void;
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

/**
 * What a person can do with one backend besides opening, connecting and starting it, which its card on the Workspace
 * has buttons for. An entry that has to wait stays in the menu and says why.
 */
export function useBackendMenu({ canManage, onOpen, onShare, onForget, onError }: BackendMenuOptions): (backend: BackendStatus) => readonly MenuItem[] {
  const api = useApi();
  const engine = useEngineActions();
  const addressOf = useBackendAddress();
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
      ...(api.capabilities.mode === 'desktop'
        ? [{ id: 'reveal', label: revealTitle(), onSelect: () => { api.reveal(backend.path, 'folder').catch(onError); } }]
        : []),
      { id: 'remove', label: 'Remove from list', disabledReason: blocked, onSelect: () => { onForget(backend); } },
    ];
  };
}
