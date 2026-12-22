
import type { BackendStatus } from '../api/types';
import { currentPlatform, shortcutLabel, SHORTCUTS } from '../commands/registry';
import { useEngineActions } from '../hooks/useEngineActions';
import { backendSubtitle } from './BackendState';
import { BackendSwitcher } from './BackendSwitcher';
import { Icon } from './Icon';
import { AREA_NAMES, PLACE_NAMES } from './places';
import type { Area, Place } from './signalStore';
export function Toolbar({
  backend,
  backends = [],
  onSwitch,
  sidebarVisible,
  place,
  placeName,
  area,
  onToggle,
  onConnect,
  onCreate,
  onOpenFolder,
  onSearch,
  onHelp,
  canCreate,
  canManage,
  tone,
  onTheme,
}: Readonly<{
  backend?: BackendStatus;
  /** Every backend, for the crumb's switcher. */
  backends?: readonly BackendStatus[];
  /** Opens another backend in the same place (UX-1). */
  onSwitch?: (path: string) => void;
  /** Whether the Backends column shows; undefined where there is none (inside a backend). */
  sidebarVisible?: boolean;
  place?: Place;
  /** The title of the place when it is not its usual name: Simulate shows the Settings page with one section (T17.S5). */
  placeName?: string;
  area?: Area;
  onToggle: () => void;
  onConnect: () => void;
  onCreate: () => void;
  onOpenFolder: () => void;
  onSearch: () => void;
  onHelp: () => void;
  canCreate: boolean;
  canManage: boolean;
  /** The tone the window shows, for the theme switch. */
  tone?: 'light' | 'dark';
  onTheme?: () => void;
}>) {
  const engine = useEngineActions();
  const platform = currentPlatform();
  const keysFor = (id: string): string => {
    const shortcut = SHORTCUTS[platform][id];
    return shortcut === undefined ? '' : shortcutLabel(shortcut, platform);
  };
  return (
    <header className="signal-toolbar yard-titlebar" data-tauri-drag-region="deep">
      {sidebarVisible !== undefined && (
        <button
          type="button"
          className="signal-quiet"
          onClick={onToggle}
          id="signal-sidebar-toggle"
          aria-controls="signal-backends"
          aria-expanded={sidebarVisible}
          aria-label="Show or hide the sidebar"
          title={`Sidebar (${keysFor('view:toggle-sidebar')})`}
        >
          <Icon name="sidebar" />
        </button>
      )}
      <div className="signal-title yard-crumbs">
        {backend && place ? (
          <>
            {onSwitch ? (
              <BackendSwitcher backend={backend} backends={backends.length > 0 ? backends : [backend]} onSwitch={onSwitch} />
            ) : (
              <span className="yard-crumb">{backend.name}</span>
            )}
            <span className="yard-crumb-sep" aria-hidden="true">
              /
            </span>
            <strong>{placeName ?? PLACE_NAMES[place]}</strong>
            <span className="signal-sr-only">{backendSubtitle(backend)}</span>
          </>
        ) : (
          <strong>{area ? AREA_NAMES[area] : 'Workspace'}</strong>
        )}
      </div>
      <button type="button" className="signal-search" aria-label="Search" onClick={onSearch}>
        <Icon name="search" />
        <span>Quick open</span>
        <kbd>{keysFor('app:search')}</kbd>
      </button>
      {backend ? (
        <>
          <button
            type="button"
            disabled={!canManage || engine.isPending || backend.state === 'starting'}
            onClick={() => {
              engine.mutate({
                kind: backend.state === 'running' ? 'stop' : 'start',
                paths: [backend.path],
              });
            }}
          >
            {backend.state === 'running' ? 'Stop' : 'Start'}
          </button>
          <button type="button" onClick={onConnect}>
            Connect
          </button>
        </>
      ) : (
        canCreate && (
          <>
            {/* The Workspace's main action; elsewhere it is one of two quiet ones. */}
            <button type="button" className={area === undefined ? 'primary' : undefined} onClick={onCreate}>
              New backend
            </button>
            <button type="button" onClick={onOpenFolder}>
              Open folder
            </button>
          </>
        )
      )}
      {onTheme && tone && (
        <button
          type="button"
          className="signal-quiet yard-theme"
          aria-label={tone === 'dark' ? 'Use light mode' : 'Use dark mode'}
          title={tone === 'dark' ? 'Light mode' : 'Dark mode'}
          onClick={onTheme}
        >
          <Icon name="theme" />
        </button>
      )}
      <button type="button" className="signal-quiet" aria-label="Help for this screen" title={`Help (${keysFor('app:help')})`} onClick={onHelp}>?</button>
      {engine.error && <span role="alert">{engine.error.message}</span>}
    </header>
  );
}
