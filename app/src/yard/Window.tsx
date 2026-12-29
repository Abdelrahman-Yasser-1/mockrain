import { SelectionContext } from './browserHistory';
import { requestEnvironmentMenu } from '../requests/EnvironmentMenu';
import { GuideContext } from '../guide/context';
import { GuidePanel } from '../guide/GuidePanel';
import type { ShowTarget } from '../guide/checklist';
import { tourById, tourFor, type TourDef } from '../guide/tours';
import { HelpSheet } from '../guide/HelpSheet';
import { useTips } from '../guide/Tip';
import { pageFor, type GuideScreen } from '../guide';
import { lazy, Suspense, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/context';
import { atLeast, type Role } from '../api/team';
import type { BackendStatus } from '../api/types';
import { ConfirmDialog, ToastProvider, useToast } from '../components';
import { CommandPalette } from '../commands/CommandPalette';
import { buildMenu, menuCommandIds } from '../commands/menu';
import { createRegistry, currentPlatform, executeCommand, type CommandContext } from '../commands/registry';
import { useNativeMenu } from '../commands/useNativeMenu';
import { useShortcuts } from '../commands/useShortcuts';
import { useAppearance } from '../commands/useAppearance';
import { keys, useBackends } from '../hooks/lb';
import { useMe } from '../hooks/team';
import { createSendCommand, SendCommandContext, useCanSend } from '../hooks/sendCommand';
import { createOpenTabs, OpenTabsContext, useOpenTabCount } from '../hooks/tabCommands';
import { LeavingContext } from '../hooks/unsaved';
import { NARROW, useMedia } from '../hooks/useMedia';
import type { RoutesPane } from '../mocks/MocksScreen';
import { useEngineActions } from '../hooks/useEngineActions';
import { NewBackendDialog } from '../shell/NewBackendDialog';
import { OpenExistingDialog } from '../shell/OpenExistingDialog';
import { Profile } from '../shell/Profile';
import { AgentsScreen } from './AgentsScreen';
import { BackendNotice } from './BackendNotice';
import { HomeBoard } from './HomeBoard';
import { Home } from './Home';
import { Bar } from './bar/Bar';
import { Header } from './header/Header';
import { SimulationPill } from './header/SimulationPill';
import { StatusBar } from './status/StatusBar';
import { ConnectSheet } from './ConnectSheet';
import { ShareDialog } from '../share/ShareDialog';
import { ShareScreen } from '../share/ShareScreen';
import { canShare } from '../share/useShare';
import { ShortcutsSheet } from './ShortcutsSheet';
import { TrustNotice } from './TrustNotice';
import { PlaceView } from './PlaceView';
import { forgetSample } from './nextStep';
import { canEditSettings, PLACE_GUIDE } from './places';
import type { Destination } from './signalStore';
import { useBackendAddress } from '../hooks/useBackendAddress';
import { useNavigation } from './useNavigation';
import { useRouteResults } from './useRouteResults';
import { Skeleton } from '../ui/Skeleton';

/** What's new loads on its own chunk; it has nothing to draw on most launches. */
const Tour = lazy(() => import('../guide/Tour').then((module) => ({ default: module.Tour })));
const WhatsNewScreen = lazy(() => import('../guide/WhatsNewScreen').then((module) => ({ default: module.WhatsNewScreen })));
const HelpScreen = lazy(() => import('../guide/HelpScreen').then((module) => ({ default: module.HelpScreen })));
const AboutScreen = lazy(() => import('./AboutScreen').then((module) => ({ default: module.AboutScreen })));
const WhatsNew = lazy(() => import('../guide/WhatsNew').then((module) => ({ default: module.WhatsNew })));

export function Window() {
  return (
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <SignalWindow />
    </ToastProvider>
  );
}
function SignalWindow() {
  const api = useApi();
  const queries = useQueryClient();
  const backends = useBackends();
  const me = useMe();
  const addressOf = useBackendAddress();
  const engine = useEngineActions();
  const { addToast } = useToast();
  const theme = useAppearance();
  const list = backends.data ?? [];
  const nav = useNavigation(list, backends.data !== undefined);
  const { route } = nav;
  const backend = route.kind === 'home' ? nav.target : nav.backend;
  const [dialog, setDialog] = useState<'create' | 'import' | 'open' | 'profile' | null>(null);
  const [connecting, setConnecting] = useState<BackendStatus | null>(null);
  const [sharing, setSharing] = useState<BackendStatus | null>(null);
  /** Whether Routes shows only the open route, without the list beside it (UX-11). */
  const [routesHidden, setRoutesHidden] = useState(false);
  /** In a narrow window there is no room beside the route, so the tree opens over the page, and starts closed. */
  const narrow = useMedia(NARROW);
  const [routesOver, setRoutesOver] = useState(false);
  /** The tabs of Routes or Requests, whichever shows, for ⌘W and ⌃Tab. */
  const [pageTabs] = useState(createOpenTabs);
  const [sendCommand] = useState(createSendCommand);
  const canSend = useCanSend(sendCommand);
  const openTabs = useOpenTabCount(pageTabs);
  const [removing, setRemoving] = useState<BackendStatus | null>(null);
  const [removingBusy, setRemovingBusy] = useState(false);
  /** Where the focus goes in Home once a backend was made or removed. */
  const [homeFocus, setHomeFocus] = useState<{ path: string | null } | null>(null);
  /** A guide page over Connect. */
  const [helpPage, setHelpPage] = useState<string | null>(null);
  /** The guide page that Help shows. Without one, Help shows its start. */
  const { reading, setReading } = nav;
  const [guideOpen, setGuideOpen] = useState(false);
  const [tour, setTour] = useState<TourDef | null>(null);
  const [guidePick, setGuidePick] = useState<Readonly<{ page: string; screen: GuideScreen }> | null>(null);
  const tips = useTips();
  const [shortcuts, setShortcuts] = useState(false);
  const [palette, setPalette] = useState<'search' | 'commands' | null>(null);
  const canCreate = api.team === null || me.data?.account.owner === true;
  const roleFor = (path: string): Role =>
    api.team === null || me.data?.account.owner
      ? 'owner'
      : (me.data?.memberships.find((m) => m.backendId === path)?.role ?? 'viewer');
  const canManage = (path: string) => atLeast(roleFor(path), 'admin');
  const report = (error: unknown) => {
    addToast({ message: error instanceof Error ? error.message : String(error), tone: 'error' });
  };
  const found = useRouteResults(nav.target, roleFor(nav.target?.path ?? ''), palette !== null, nav.askRoutes);
  const onRoutes = route.kind === 'place' && route.place === 'mocks' && backend?.state === 'running';
  const routesPane: RoutesPane = {
    hidden: routesHidden,
    onShow: () => { if (narrow) setRoutesOver(true); else setRoutesHidden(false); },
    ...(narrow ? { over: { open: routesOver, onClose: () => { setRoutesOver(false); } } } : {}),
  };
  const toggleRoutes = () => {
    if (narrow) {
      setRoutesOver(!routesOver);
      return;
    }
    // The list takes the focused row with it, so the focus goes to the button that brings it back.
    if (!routesHidden && document.activeElement?.closest('#mocks-routes')) document.getElementById('yard-routes-toggle')?.focus();
    setRoutesHidden(!routesHidden);
  };
  const signOut = () => {
    void api.session
      ?.logout()
      .then(() => {
        window.location.reload();
      })
      .catch(report);
  };
  const added = (value: BackendStatus, show: (path: string) => void) => {
    queries.setQueryData<BackendStatus[]>(keys.backends, (previous) => [
      ...(previous ?? []).filter((b) => b.path !== value.path),
      value,
    ]);
    setDialog(null);
    show(value.path);
    void queries.invalidateQueries({ queryKey: keys.backends });
  };
  const opened = (value: BackendStatus) => { added(value, nav.open); };
  /** A new backend waits in Home, on its first step. One that runs already, after an import, shows its routes. */
  const created = (value: BackendStatus) => {
    forgetSample(value.path);
    if (value.state === 'running') opened(value);
    else added(value, (path) => { nav.showNew(path, () => { setHomeFocus({ path }); }); });
  };
  const openFolder = () => {
    if (api.capabilities.mode === 'web') {
      setDialog('open');
      return;
    }
    void api
      .openBackend()
      .then((value) => {
        if (value) opened(value);
      })
      .catch(report);
  };
  const helpScreen: GuideScreen = connecting
    ? 'connect'
    : route.kind !== 'place' || !backend
      ? 'home'
      : PLACE_GUIDE[route.place];
  const onHelpPage = route.kind === 'area' && route.area === 'help';
  /** The Help page (T17.W5), on one page of the guide or at its start. Over Connect help stays a dialog, so Escape goes back to it. */
  const openHelp = (page: string | null = null) => {
    if (connecting) {
      setHelpPage(page ?? pageFor('connect')?.id ?? 'connect');
      return;
    }
    nav.go('help', () => {
      setGuideOpen(false);
      setReading(page);
    });
  };
  const goTo = (id: Destination) => {
    if (id === 'help') openHelp();
    else nav.go(id);
  };
  /** Learn more opens its page beside the place, so what a person does there stays. */
  const showGuide = (page: string) => {
    if (connecting || onHelpPage) {
      openHelp(page);
      return;
    }
    setGuidePick({ page, screen: helpScreen });
    setGuideOpen(true);
  };
  /** A tour runs where it belongs (J5): on Home, on a page of its own, or in a place of a backend. */
  const startTour = (found: TourDef) => {
    nav.go(found.home ? 'home' : (found.area ?? found.place ?? nav.current), () => {
      setGuideOpen(false);
      setTour(found);
    });
  };
  /** "Show me" from Get started: the place or the page, with its guide page beside it. */
  const showMe = ({ page, place, area }: ShowTarget) => {
    const found = tourFor(page);
    if (found) {
      startTour(found);
      return;
    }
    nav.go(area ?? place ?? nav.current, () => {
      setGuidePick({ page, screen: place && nav.target ? PLACE_GUIDE[place] : 'home' });
      setGuideOpen(true);
    });
  };
  const toggleGuide = () => {
    if (connecting || onHelpPage) {
      openHelp();
      return;
    }
    setGuidePick(null);
    setGuideOpen((value) => !value);
  };
  const platform = currentPlatform();
  const context: CommandContext = {
    platform,
    name: backend?.name ?? '',
    anyRunning: list.some((b) => b.state === 'running' && canManage(b.path)),
    canOpenPlaces: nav.target !== undefined,
    onRoutes,
    openTabs,
    running: backend?.state === 'running',
    starting: backend?.state === 'starting',
    busy: engine.isPending,
    canCreate,
    canManage: backend ? canManage(backend.path) : false,
    hasProject: Boolean(backend),
    hasDocs: true,
    desktop: api.capabilities.mode === 'desktop',
    modalOpen: dialog !== null || connecting !== null || sharing !== null || removing !== null || shortcuts || helpPage !== null,
    helpAvailable: connecting !== null && helpPage === null,
    tipsEnabled: tips.enabled,
    canShare: canShare(api),
  };
  const commands = createRegistry(
    {
      create: () => {
        setDialog('create');
      },
      open: openFolder,
      go: goTo,
      start: () => {
        if (backend) engine.mutate({ kind: 'start', paths: [backend.path] });
      },
      stop: () => {
        if (backend) engine.mutate({ kind: 'stop', paths: [backend.path] });
      },
      restart: async () => {
        if (!backend) return;
        await engine.mutateAsync({ kind: 'stop', paths: [backend.path] });
        await engine.mutateAsync({ kind: 'start', paths: [backend.path] });
      },
      changePort: () => {
        nav.openSettings('server', backend?.path);
      },
      importFile: () => {
        setDialog('import');
      },
      connect: () => {
        if (backend) setConnecting(backend);
      },
      share: () => {
        if (backend) setSharing(backend);
      },
      copyAddress: async () => {
        const url = backend ? addressOf(backend) : null;
        if (url !== null) {
          await navigator.clipboard.writeText(url);
          addToast({ message: 'Address copied.' });
        }
      },
      reveal: async () => {
        if (backend) await api.reveal(backend.path, 'folder');
      },
      stopAll: () => {
        engine.mutate({
          kind: 'stop',
          paths: list.filter((b) => b.state === 'running' && canManage(b.path)).map((b) => b.path),
        });
      },
      // ⌘K's Open <backend> switches like the name in the header: it keeps the place you are in (UX-1).
      activate: nav.switchTo,
      toggleRoutes,
      closeTab: pageTabs.run.close,
      stepTab: pageTabs.run.step,
      closeWindow: () => api.closeWindow?.(),
      environment: () => {
        nav.go('runner', requestEnvironmentMenu);
      },
      theme: theme.setTheme,
      search: () => {
        setPalette('search');
      },
      help: toggleGuide,
      tips: () => {
        tips.setEnabled(!tips.enabled);
      },
      resetGuide: tips.reset,
      shortcuts: () => {
        setShortcuts(true);
      },
      docs: () => {
        if (backend) return api.openDocs(backend.path, 'swagger');
      },
    },
    list,
    context,
  );
  const run = (id: string) => {
    void executeCommand(commands, id, context).catch(report);
  };
  /** A key, also one of the native menu, never acts on the tabs behind a dialog. Quick open runs its choice itself. */
  const runKey = (id: string) => {
    if (id.startsWith('tab:') && document.querySelector('[aria-modal="true"]') !== null) return;
    run(id);
  };
  const menus = { commands, context, run };
  const menu = buildMenu(commands, context);
  const nativeReady = useNativeMenu(api, menu, runKey, report);
  useShortcuts(commands, runKey, nativeReady ? menuCommandIds(menu) : undefined);
  const connectBackend = connecting
    ? (list.find((b) => b.path === connecting.path) ?? connecting)
    : null;
  async function remove() {
    if (!removing || removingBusy) return;
    setRemovingBusy(true);
    try {
      await api.removeBackend(removing.path);
      const at = list.findIndex((b) => b.path === removing.path);
      forgetSample(removing.path);
      nav.forget(removing.path);
      queries.setQueryData<BackendStatus[]>(keys.backends, (previous) =>
        previous?.filter((b) => b.path !== removing.path),
      );
      setRemoving(null);
      // The menu's button went with its row, so the next row takes the focus.
      setHomeFocus({ path: (list[at + 1] ?? list[at - 1])?.path ?? null });
      await queries.invalidateQueries({ queryKey: keys.backends });
    } catch (error) {
      report(error);
    } finally {
      setRemovingBusy(false);
    }
  }
  return (
    <GuideContext value={showGuide}>
    <LeavingContext value={nav.leavingContext}>
    <OpenTabsContext value={pageTabs}>
    <SendCommandContext value={sendCommand}>
    <div className="signal-app">
      <div className="signal-window yard-window" data-guide={guideOpen} data-quiet={route.kind === 'area' || nav.current === 'settings'}>
        <Header
          places={<Bar current={nav.current} onSelect={goTo} menus={menus} />}
          details={
            <StatusBar
              backend={backend}
              platform={platform}
              // Routes says itself when there is something to send. In Requests a viewer cannot send.
              sends={canSend || (route.kind === 'place' && route.place === 'runner' && backend?.state === 'running' && atLeast(roleFor(backend.path), 'editor'))}
              run={run}
            />
          }
          address={backend && !backends.isError ? addressOf(backend) : null}
          backend={backend}
          backends={list}
          lost={backends.isError}
          menus={menus}
          tone={theme.tone}
          {...(onRoutes ? { routesShown: narrow ? routesOver : !routesHidden } : {})}
          {...(me.data
            ? {
                account: {
                  name: me.data.account.name,
                  email: me.data.account.email,
                  onProfile: () => {
                    setDialog('profile');
                  },
                  ...(api.session ? { onSignOut: signOut } : {}),
                },
              }
            : {})}
        >
          {backend && (
            <SimulationPill
              key={backend.path}
              backend={backend}
              canManage={canManage(backend.path)}
              onOpen={() => {
                nav.go('simulate');
              }}
            />
          )}
        </Header>
        <div className="signal-main">
          {backend && route.kind === 'place' && <TrustNotice backend={backend} owner={roleFor(backend.path) === 'owner'} />}
          {backend && route.kind === 'place' && (
            <BackendNotice
              backend={backend}
              canManage={canManage(backend.path)}
              busy={engine.isPending}
              onStart={() => {
                engine.mutate({ kind: 'start', paths: [backend.path] });
              }}
              onChangePort={() => {
                nav.openSettings('server', backend.path);
              }}
            />
          )}
          {backends.isError && backends.data !== undefined && <div className="signal-notice error" role="alert" aria-label="Connection"><p>{backends.error.message}</p></div>}
          {engine.error && <p role="alert">{engine.error.message}</p>}
          <main className="signal-page">
            <SelectionContext value={nav.selection} key={nav.visit}>
            {route.kind === 'area' && route.area === 'agents' ? (
              <AgentsScreen recent={nav.state.recentBackends} />
            ) : route.kind === 'area' && route.area === 'share' ? (
              <ShareScreen />
            ) : route.kind === 'area' ? (
              <Suspense fallback={<Skeleton label="Reading the page" variant="list" rows={3} />}>
                {route.area === 'help' ? (
                  <HelpScreen
                    page={reading}
                    onPage={openHelp}
                    commands={commands}
                    canOpenPlaces={nav.target !== undefined}
                    onGo={goTo}
                    onConnect={() => { if (nav.target) setConnecting(nav.target); }}
                    onTour={startTour}
                    onShowMe={showMe}
                  />
                ) : route.area === 'whats-new' ? (
                  <WhatsNewScreen onGuide={showGuide} />
                ) : (
                  <AboutScreen
                    onWhatsNew={() => { nav.go('whats-new'); }}
                    onGuide={openHelp}
                    onShortcuts={() => { setShortcuts(true); }}
                  />
                )}
              </Suspense>
            ) : route.kind === 'home' ? (
              <>
                {backend?.state === 'running' && (
                  <HomeBoard
                    key={backend.path}
                    backend={backend.path}
                    canWrite={atLeast(roleFor(backend.path), 'editor')}
                    open={(id) => { nav.askRoutes({ do: 'open', id }); }}
                    add={() => { nav.askRoutes({ do: 'new' }); }}
                    inspect={nav.openTraffic}
                    traffic={() => { nav.go('traffic'); }}
                  />
                )}
                <Home
                  compact={backend?.state === 'running'}
                  onOpen={nav.open}
                  onCreate={() => {
                    setDialog('create');
                  }}
                  onOpenFolder={openFolder}
                  onImport={() => {
                    setDialog('import');
                  }}
                  onForget={setRemoving}
                  onShare={setSharing}
                  onConnect={setConnecting}
                  onShowMe={showMe}
                  onGuide={showGuide}
                  canCreate={canCreate}
                  canManage={canManage}
                  focus={homeFocus}
                  onFocused={() => { setHomeFocus(null); }}
                />
              </>
            ) : backend ? (
              <PlaceView backend={backend} place={route.place} role={roleFor(backend.path)} nav={nav} routes={routesPane} />
            ) : (
              <div className="signal-empty">
                <h1>Backend unavailable</h1>
                <p>
                  {backends.isPending
                    ? 'Reading the backend…'
                    : 'This backend is no longer in the list.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    nav.go('home');
                  }}
                >
                  Home
                </button>
              </div>
            )}
            </SelectionContext>
          </main>
        </div>
        {guideOpen && (
          <GuidePanel
            screen={helpScreen}
            pageId={guidePick?.screen === helpScreen ? guidePick.page : undefined}
            shortcut={commands.find((command) => command.id === 'app:help')?.shortcut}
            onChoose={(page) => {
              setGuidePick({ page, screen: helpScreen });
            }}
            onClose={() => {
              setGuideOpen(false);
            }}
            onTour={(id) => {
              const found = tourById(id);
              if (found) startTour(found);
            }}
          />
        )}
        {shortcuts && <ShortcutsSheet commands={commands} onClose={() => { setShortcuts(false); }} />}
        {/* The What's new place shows the same notes, so the dialog stays out of its way. */}
        {!(route.kind === 'area' && route.area === 'whats-new') && <Suspense fallback={null}><WhatsNew onGuide={showGuide} /></Suspense>}
        {tour && <Suspense fallback={null}><Tour key={tour.id} tour={tour} onEnd={() => { setTour(null); }} /></Suspense>}
        {palette && (
          <CommandPalette
            mode={palette}
            commands={commands}
            context={context}
            onClose={() => {
              setPalette(null);
            }}
            onRun={run}
            onGuide={openHelp}
            {...(found === undefined ? {} : { found })}
          />
        )}
        {(dialog === 'create' || dialog === 'import') && (
          <NewBackendDialog
            {...(dialog === 'import' ? { startWith: 'openapi' as const } : {})}
            onClose={() => {
              setDialog(null);
            }}
            onCreated={created}
          />
        )}
        {dialog === 'open' && (
          <OpenExistingDialog
            onClose={() => {
              setDialog(null);
            }}
            onOpened={opened}
          />
        )}
        {dialog === 'profile' && (
          <Profile
            onClose={() => {
              setDialog(null);
            }}
          />
        )}
        {connectBackend && (
          <ConnectSheet
            backend={connectBackend}
            onClose={() => {
              setConnecting(null);
            }}
            {...(canEditSettings(roleFor(connectBackend.path))
              ? {
                  onSettings: () => {
                    setConnecting(null);
                    nav.openSettings('server', connectBackend.path);
                  },
                }
              : {})}
            onAgents={() => {
              setConnecting(null);
              nav.go('agents');
            }}
          >
            {helpPage !== null && <HelpSheet key={helpPage} screen="connect" pageId={helpPage} onClose={() => { setHelpPage(null); }} />}
          </ConnectSheet>
        )}
        {sharing && (
          <ShareDialog
            backend={list.find((b) => b.path === sharing.path) ?? sharing}
            onClose={() => {
              setSharing(null);
            }}
          />
        )}
        <ConfirmDialog
          open={removing !== null}
          title="Remove backend from list?"
          description="The backend folder and its data stay on disk. You can open it again."
          confirmLabel="Remove"
          cancelLabel="Cancel"
          onCancel={() => {
            if (!removingBusy) setRemoving(null);
          }}
          onConfirm={() => {
            void remove();
          }}
        />
        <ConfirmDialog
          open={nav.leaving}
          title="Leave without saving?"
          description="What you typed here is not saved."
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          danger
          onCancel={nav.stay}
          onConfirm={nav.leaveNow}
        />
      </div>
    </div>
    </SendCommandContext>
    </OpenTabsContext>
    </LeavingContext>
    </GuideContext>
  );
}
