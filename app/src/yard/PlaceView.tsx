import { lazy, Suspense, type ReactNode } from 'react';

import type { Role } from '../api/team';
import type { BackendStatus } from '../api/types';
import { RoleProvider } from '../hooks/team';
import { APP_USERS } from '../content/appUsers';
import { Skeleton } from '../ui/Skeleton';
import '../ui/read-page.css';
import { BackendOnly } from './BackendOnly';
import type { RoutesPane } from '../mocks/MocksScreen';
import { canEditSettings, NAMES } from './places';
import type { Place } from './signalStore';
import type { Navigation } from './useNavigation';

// Each place loads when it first opens, so the first download stays small (AC-LP-6).
const MocksScreen = lazy(() => import('../mocks/MocksScreen').then((module) => ({ default: module.MocksScreen })));
const HistoryPlace = lazy(() => import('../requests/HistoryPlace').then((module) => ({ default: module.HistoryPlace })));
const TrafficScreen = lazy(() => import('../traffic/TrafficScreen').then((module) => ({ default: module.TrafficScreen })));
const DataPlace = lazy(() => import('../content/DataPlace').then((module) => ({ default: module.DataPlace })));
const ContentPlace = lazy(() => import('../content/ContentPlace').then((module) => ({ default: module.ContentPlace })));
const RequestsScreen = lazy(() => import('../requests/RequestsScreen').then((module) => ({ default: module.RequestsScreen })));
const SimulateScreen = lazy(() => import('../simulate/SimulateScreen').then((module) => ({ default: module.SimulateScreen })));
const SettingsPage = lazy(() => import('../settings/SettingsPage').then((module) => ({ default: module.SettingsPage })));

/** The class of each place's page, and what stands in while it loads. */
const LOOK: Readonly<Record<Place, Readonly<{ page: string; skeleton: 'list' | 'table' | 'settings' }>>> = {
  mocks: { page: 'mocks-place', skeleton: 'list' },
  history: { page: 'history-place', skeleton: 'table' },
  traffic: { page: 'traffic-place', skeleton: 'table' },
  simulate: { page: 'read-page', skeleton: 'settings' },
  data: { page: '', skeleton: 'list' },
  content: { page: '', skeleton: 'list' },
  runner: { page: 'runner-place', skeleton: 'list' },
  settings: { page: 'settings-place', skeleton: 'settings' },
};

/** The open place of a backend. Another backend gets a fresh screen, so nothing of the one before stays in it. */
export function PlaceView({ backend, place, role, nav, routes }: Readonly<{
  backend: BackendStatus;
  place: Place;
  role: Role;
  nav: Navigation;
  /** Where the tree of routes shows. */
  routes: RoutesPane;
}>) {
  const { path } = backend;
  const { request } = nav;
  const screens: Readonly<Record<Place, () => ReactNode>> = {
    mocks: () => <BackendOnly backend={backend} show={() => <MocksScreen backend={backend} pane={routes} view={{ value: nav.state.routes[path], change: (update) => { nav.changeRoutes(path, update); } }} onOpenTable={nav.openTable} onOpenUsers={() => { nav.openTable(APP_USERS); }} onOpenTraffic={nav.openTraffic} onOpenRequests={() => { nav.go('runner'); }} onAskedTaken={nav.requestTaken} {...(request?.place === 'mocks' ? { asked: request.ask } : {})} />} />,
    history: () => <BackendOnly backend={backend} show={() => <HistoryPlace backend={path} onOpen={nav.openRequest} onOpenRoute={nav.openRoute} onOpenRoutes={() => { nav.go('mocks'); }} />} />,
    traffic: () => (
      <BackendOnly
        backend={backend}
        show={() => (
          <TrafficScreen
            backend={backend}
            onSettings={canEditSettings(role) ? () => { nav.go('settings'); } : undefined}
            onOpenRequests={() => { nav.go('runner'); }}
            onOpenRoute={nav.openRoute}
            onOpenRoutes={() => { nav.go('mocks'); }}
            {...(request?.place === 'traffic' ? { shows: request.entry } : {})}
          />
        )}
      />
    ),
    simulate: () => (
      <BackendOnly backend={backend} show={() => <SimulateScreen backend={backend} onOpenRoutes={() => { nav.go('mocks'); }} onViewTraffic={() => { nav.go('traffic'); }} />} />
    ),
    data: () => (
      // A table that a route or a file asked for opens the place again, on that table.
      <DataPlace key={request?.place === 'data' ? request.table : ''} backend={backend} {...(request?.place === 'data' ? { initialTable: request.table } : {})} />
    ),
    content: () => <ContentPlace backend={backend} onOpenTable={nav.openTable} />,
    runner: () => <BackendOnly backend={backend} show={() => <RequestsScreen backend={path} {...(request?.place === 'runner' ? { handed: request.handed } : {})} />} />,
    settings: () => (
      <SettingsPage
        backend={backend}
        onOpen={(opened) => { nav.open(opened); }}
        onRemoved={() => { nav.forget(path); }}
        onSimulate={() => { nav.go('simulate'); }}
        {...(request?.place === 'settings' ? { request } : {})}
      />
    ),
  };
  const { page, skeleton } = LOOK[place];
  // A place that needs the engine shows one sentence while the backend is not running, with the page's own space.
  const look = backend.state === 'running' || skeleton === 'settings' ? page : '';
  return (
    <RoleProvider role={role}>
      <div key={`${path}:${place}`} className={`signal-place ${look}`.trim()}>
        <h1 className={page === 'read-page' ? undefined : 'signal-sr-only'}>{NAMES[place]}</h1>
        <Suspense fallback={<Skeleton label={`Reading ${NAMES[place]}`} variant={skeleton} />}>{screens[place]()}</Suspense>
      </div>
    </RoleProvider>
  );
}
