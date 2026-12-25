
import darkLogo from '../assets/wordmark-dark.svg';
import lightLogo from '../assets/wordmark-light.svg';
import { BRAND } from '../brand';
import type { BackendStatus } from '../api/types';
import { currentPlatform, shortcutLabel, SHORTCUTS } from '../commands/registry';
import { useEngineActions } from '../hooks/useEngineActions';
import { backendSubtitle } from './BackendState';
import { BackendSwitcher } from './BackendSwitcher';
import { Icon } from './Icon';
import { NAMES } from './places';
import type { Destination } from './signalStore';
export function Toolbar({
  backend,
  backends = [],
  onSwitch,
  routesShown,
  current,
  onToggleRoutes,
  onConnect,
  onCreate,
  onOpenFolder,
  onSearch,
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
  /** Whether the list of routes shows; undefined away from Routes, where there is no button for it. */
  routesShown?: boolean;
  /** The place or page the window is on. */
  current: Destination;
  onToggleRoutes: () => void;
  onConnect: () => void;
  onCreate: () => void;
  onOpenFolder: () => void;
  onSearch: () => void;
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
      <img className="yard-wordmark" src={tone === 'light' ? lightLogo : darkLogo} alt={BRAND.product.shortName} width={120} height={33} />
      {routesShown !== undefined && (
        <button
          type="button"
          className="signal-quiet"
          onClick={onToggleRoutes}
          id="yard-routes-toggle"
          aria-controls="mocks-routes"
          aria-expanded={routesShown}
          aria-label="Show or hide the routes"
          title={`${routesShown ? 'Hide' : 'Show'} the routes (${keysFor('view:toggle-routes')})`}
        >
          <Icon name="sidebar" />
        </button>
      )}
      <div className="signal-title yard-crumbs">
        {backend ? (
          <>
            {onSwitch ? (
              <BackendSwitcher backend={backend} backends={backends.length > 0 ? backends : [backend]} onSwitch={onSwitch} />
            ) : (
              <span className="yard-crumb">{backend.name}</span>
            )}
            <span className="yard-crumb-sep" aria-hidden="true">
              /
            </span>
            <strong>{NAMES[current]}</strong>
            <span className="signal-sr-only">{backendSubtitle(backend)}</span>
          </>
        ) : (
          <strong>{NAMES[current]}</strong>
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
            <button type="button" className={current === 'home' ? 'primary' : undefined} onClick={onCreate}>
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
      {engine.error && <span role="alert">{engine.error.message}</span>}
    </header>
  );
}
