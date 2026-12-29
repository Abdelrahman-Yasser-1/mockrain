import { usePageItem } from '../yard/browserHistory';
import { useEffect, useEffectEvent, useRef, useState, type ClipboardEvent } from 'react';

import { useApi } from '../api/context';
import { atLeast } from '../api/team';
import { shortcutLabel } from '../commands/registry';
import type { BackendStatus, Definition, EndpointDef, Scenarios, Stats } from '../api/types';
import type { RoutesView } from '../yard/signalStore';
import { ContextMenu, type MenuItem, type MenuPosition } from '../components/ContextMenu';
import { EmptyState } from '../components/EmptyState';
import { TabPanel, Tabs, type TabLabels } from '../components/Tabs';
import { useToast } from '../components/Toast';
import { useAdminQuery, useRefresh } from '../hooks/lb';
import { useMe, useRole } from '../hooks/team';
import { useTrust } from '../hooks/trust';
import { errorMessage } from '../lib/errors';
import { MenuButton } from '../ui/controls';
import { AddRoutes, CopyRoute, isCurl, type AddTab } from './AddRoutes';
import { kindOf } from './kinds';
import { DraftNotice } from './DraftNotice';
import { draftKeys, newRouteKey } from './drafts';
import { RouteDetail } from './RouteDetail';
import { curlFor, drawnMethod, drawnName, endpointUrl, linkedSpec } from './routes';
import { factsOf, factsText } from './folders';
import { viewOf } from './routeTabs';
import { RouteTree } from './RouteTree';
import { useRunningCalls } from './useCalls';
import type { RouteAsk } from '../yard/useNavigation';
import { routeName, TAB_GROUP, useRouteTabs, type KeptView } from './useRouteTabs';
import './mocks.css';
import {useRequestLog} from '../hooks/useRequestLog';
import {LiveCalls} from '../yard/LiveCalls';
import {useMedia} from '../hooks/useMedia';
import { Skeleton } from '../ui/Skeleton';
import { ReadFailed } from '../ui/ReadFailed';

/** What the main column shows in place of the open tab: Add routes on one of its tabs, or the form for a copy of a route. */
type Panel = { kind: 'add'; tab: AddTab; curl?: string } | { kind: 'copy'; endpoint: EndpointDef };
type Menu = { endpoint: EndpointDef; position: MenuPosition; returnFocus: HTMLElement };

const LABELS: TabLabels = {
  list: 'Open routes',
  more: 'More open routes',
  close: (name) => `Close ${name}`,
  menu: (name) => `Actions for the tab ${name}`,
  closeTab: 'Close',
  closeOthers: 'Close others',
  closeAll: 'Close all',
  running: 'Running',
  unsaved: 'Unsaved edits',
};

/** Where the tree of routes shows. The window owns it, because its header has the button (T17.W3a). */
export type RoutesPane = Readonly<{
  hidden: boolean;
  /** Shows the tree, wherever it goes. */
  onShow?: () => void;
  /** In a narrow window the tree opens over the page. */
  over?: Readonly<{ open: boolean; onClose: () => void }>;
}>;
/**
 * The Mocks place (E1, E2, E8, T17.W3a): the routes of a running backend in folders, and the open ones in tabs beside
 * them, or Add routes (E6) in their place. Pasting a cURL command in Mocks opens Add routes on Paste cURL, already
 * read. `onOpenTable` opens a collection's table in the Data place.
 */
export function MocksScreen({
  backend,
  onOpenTable,
  onOpenUsers,
  onOpenTraffic,
  onOpenRequests,
  asked,
  onAskedTaken,
  pane = { hidden: false },
  view: kept,
}: {
  backend: BackendStatus;
  onOpenTable?: (collection: string) => void;
  /** Opens the app users in the Data place. */
  onOpenUsers?: () => void;
  /** Opens a request in Traffic, by its key. */
  onOpenTraffic?: (entry: string) => void;
  /** Opens Requests. */
  onOpenRequests?: () => void;
  /** What Quick open asks for: a route to open or to send, or a new one. It is done once, and `onAskedTaken` says so. */
  asked?: RouteAsk;
  onAskedTaken?: () => void;
  pane?: RoutesPane;
  /** The window keeps it between starts. Alone, the screen keeps it itself. */
  view?: KeptView;
}) {
  const path = backend.path;
  const log = useRequestLog(path);
  const narrowCalls = useMedia('(max-width: 1160px)');
  const [toggleCalls, setToggleCalls] = useState<boolean>();
  const calls = toggleCalls ?? !narrowCalls;
  const api = useApi();
  const me = useMe();
  const role = useRole();
  const trust = useTrust(backend, role === 'owner');
  const { addToast } = useToast();
  const refresh = useRefresh(path);
  const definition = useAdminQuery<Definition>(path, '/definition');
  const scenarios = useAdminQuery<Scenarios>(path, '/scenarios');
  const stats = useAdminQuery<Stats>(path, '/stats', { refetchInterval: 3000 });
  const [own, setOwn] = useState<RoutesView>();
  const keptView: KeptView = kept ?? { value: own, change: setOwn };
  const [ownPanel, setPanel] = useState<Panel | null>(null);
  const askedSend = asked?.do === 'send' ? asked.id : undefined;
  const [seenAsk, setSeenAsk] = useState<RouteAsk>();
  if (asked !== seenAsk) {
    setSeenAsk(asked);
    if (asked?.do === 'open') setPanel(null);
    if (asked?.do === 'new') setPanel({ kind: 'add', tab: 'new' });
  }
  // A route that Quick open wants to send shows at once, over a form for a new route.
  const panel = askedSend === undefined ? ownPanel : null;
  const open = useRouteTabs(path, definition.data, keptView, panel === null ? undefined : () => { setPanel(null); });
  usePageItem(definition.data === undefined ? undefined : open.active?.id ?? '');
  const filter = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const running = useRunningCalls(path, open.tabs.map((tab) => tab.id));
  /** The route that a Send from the menu opens, until it has sent. `askedSend` is the same from Quick open. */
  const [pendingSend, setPendingSend] = useState<string | null>(null);
  const sendStarted = () => {
    setPendingSend(null);
    if (askedSend === undefined) return;
    setPanel(null);
    // Quick open closed, and what had the focus before it can be gone with its place.
    setToAddress((count) => count + 1);
    onAskedTaken?.();
  };
  const address = useRef<HTMLDivElement>(null);
  /** Counts the routes opened with Enter: each one takes the focus to its address. */
  const [toAddress, setToAddress] = useState(0);
  useEffect(() => {
    if (toAddress > 0) address.current?.focus();
  }, [toAddress]);
  /** Set when Quick open opened a route, until its page shows and its address has the focus. */
  const askedOpen = useRef(false);
  useEffect(() => {
    if (!askedOpen.current) return;
    askedOpen.current = false;
    address.current?.focus();
  });
  const canWrite = atLeast(role, 'editor');
  const leaveOver = useEffectEvent(() => pane.over?.onClose());
  // The tree over the page belongs to this visit: coming back to Routes starts without it.
  useEffect(() => () => { leaveOver(); }, []);
  /** Counts the times the tree was asked for, so that the filter has the focus once the tree shows. */
  const [finds, setFinds] = useState(0);
  useEffect(() => {
    if (finds > 0) filter.current?.focus();
  }, [finds]);
  // Another window, an agent or an editor can change the routes. A window that gets the focus reads them again.
  const readAgain = useEffectEvent(() => {
    void definition.refetch();
    void scenarios.refetch();
  });
  useEffect(() => {
    const onFocus = () => { readAgain(); };
    window.addEventListener('focus', onFocus);
    return () => { window.removeEventListener('focus', onFocus); };
  }, []);

  const openTab = (id: string) => {
    setPanel(null);
    open.open(id);
  };
  /** Opens a route and sends it, once its page shows. */
  const send = (endpoint: EndpointDef) => {
    openTab(endpoint.id);
    setPendingSend(endpoint.id);
  };
  /** Closes the tree when it lies over the page. The focus goes back to what opened it, or to the open tab. */
  const over = pane.over;
  const closeOver =
    over === undefined
      ? undefined
      : () => {
          over.onClose();
          open.settle();
        };
  const takeAsked = useEffectEvent((ask: RouteAsk) => {
    if (ask.do === 'new') closeOver?.();
    else if (definition.data?.endpoints?.some((endpoint) => endpoint.id === ask.id) === true) {
      open.open(ask.id);
      // The call is still to come. `sendStarted` says when it is on its way.
      if (ask.do === 'send') return;
      askedOpen.current = true;
    }
    onAskedTaken?.();
  });
  const loaded = definition.data !== undefined;
  useEffect(() => {
    if (asked !== undefined && loaded) takeAsked(asked);
  }, [asked, loaded]);

  const report = (error: unknown) => {
    addToast({ message: errorMessage(error), tone: 'error' });
  };
  if (definition.isError) return <ReadFailed what="The routes" error={definition.error} retry={definition.refetch} />;
  if (definition.data === undefined) return <Skeleton label="Reading the routes" variant="list" />;
  const data = definition.data;
  const endpoints = data.endpoints ?? [];
  const view = viewOf(keptView.value, endpoints);
  const keep = (part: Partial<RoutesView>) => { keptView.change((current) => ({ ...viewOf(current, endpoints), ...part })); };
  /** No tab is the open one while the main column shows something else. */
  const selected = panel === null ? open.active : undefined;
  const spec = linkedSpec(data);
  const origin =
    api.team !== null
      ? `${me.data?.publicOrigin ?? window.location.origin}/b/${path}`
      : `${backend.scheme ?? 'http'}://localhost:${String(backend.port ?? data.port ?? 8443)}`;
  const urlOf = (endpoint: EndpointDef) => endpointUrl(origin, data, endpoint.path);
  const copy = (text: string, done: string) => {
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(() => {
        addToast({ message: done });
      })
      .catch(report);
  };
  const removeRoute = (endpoint: EndpointDef) => {
    if (panel?.kind === 'copy' && panel.endpoint.id === endpoint.id) setPanel(null);
    void open.remove(endpoint);
  };
  const menuItems = (endpoint: EndpointDef): readonly MenuItem[] => {
    const blocked = canWrite ? undefined : 'An editor role is required';
    return [
      ...(kindOf(endpoint) !== null
        ? []
        : [{ id: 'send', label: 'Send', onSelect: () => { send(endpoint); } }]),
      { id: 'duplicate', label: 'Duplicate', disabledReason: blocked, onSelect: () => { setPanel({ kind: 'copy', endpoint }); } },
      { id: 'sep1', separator: true },
      { id: 'url', label: 'Copy URL', onSelect: () => { copy(urlOf(endpoint), 'Copied the URL.'); } },
      { id: 'curl', label: 'Copy as cURL', onSelect: () => { copy(curlFor(endpoint, urlOf(endpoint)), 'Copied the cURL command.'); } },
      { id: 'sep2', separator: true },
      { id: 'delete', label: 'Delete', danger: true, disabledReason: blocked, onSelect: () => { removeRoute(endpoint); } },
    ];
  };
  const openRoute = (id: string, focus: boolean) => {
    openTab(id);
    if (closeOver !== undefined) closeOver();
    else if (focus) setToAddress((count) => count + 1);
  };
  const findRoute = () => {
    pane.onShow?.();
    setFinds((count) => count + 1);
  };

  const addRoutes = (tab: AddTab) => {
    setPanel({ kind: 'add', tab });
    closeOver?.();
  };
  /** After a new route or a copy was saved: its tab opens once the routes are read again. */
  const added = async (id: string, draft: string) => {
    await refresh();
    open.drop(draft);
    openTab(id);
  };
  // A cURL command pasted anywhere in Mocks, outside a field, opens Paste cURL with it already read.
  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    if (!canWrite) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null) return;
    const text = event.clipboardData.getData('text/plain');
    if (!isCurl(text)) return;
    event.preventDefault();
    setPanel({ kind: 'add', tab: 'curl', curl: text });
  };

  return (
    <div className="mocks" onPaste={onPaste}>
      <RouteTree
        backend={path}
        name={data.name}
        spec={spec}
        endpoints={endpoints}
        entries={log.entries}
        basePath={typeof data.basePath === 'string' ? data.basePath : undefined}
        scenarios={scenarios.data}
        stats={stats.data?.endpoints}
        blocked={trust.blocked}
        selected={selected?.id ?? null}
        folded={view.folded}
        onFolded={(folded) => { keep({ folded }); }}
        width={view.width}
        onWidth={(width) => { keep({ width }); }}
        hidden={pane.hidden}
        {...(over === undefined || closeOver === undefined ? {} : { over: { open: over.open, onClose: closeOver } })}
        filterRef={filter}
        canWrite={canWrite}
        onOpen={openRoute}
        onMenu={(id, position, row) => {
          const endpoint = endpoints.find((item) => item.id === id);
          if (endpoint !== undefined) setMenu({ endpoint, position, returnFocus: row });
        }}
        onNew={() => { addRoutes('new'); }}
        onImport={() => { addRoutes('import'); }}
      />
      <div className="mocks-main">
        <div className="mocks-tab-line">
        {endpoints.length === 0 ? null : (
          <Tabs
            id={TAB_GROUP}
            variant="underline"
            tabs={open.tabs.map((endpoint) => ({
              id: endpoint.id,
              title: endpoint.path,
              name: drawnName(endpoint),
              icon: <span className={`mocks-method ${endpoint.method.toLowerCase()}`}>{drawnMethod(endpoint.method)}</span>,
              dirty: open.changed(endpoint.id),
              running: running.has(endpoint.id),
            }))}
            activeId={selected?.id ?? null}
            labels={api.capabilities.mode === 'desktop' ? { ...LABELS, closeShortcut: shortcutLabel({ key: 'w' }) } : LABELS}
            onActivate={openTab}
            onClose={open.close}
            onReorder={open.order}
            action={
              <MenuButton
                label={canWrite ? 'Open or add a route' : 'Open a route'}
                className="mocks-tab-add"
                items={[
                  { id: 'open', label: 'Open a route…' },
                  ...(canWrite ? [{ id: 'new', label: 'New route…' }, { id: 'import', label: 'Import a file…' }, { id: 'curl', label: 'Paste cURL…' }] : []),
                ]}
                onSelect={(id) => {
                  if (id === 'open') findRoute();
                  else addRoutes(id as AddTab);
                }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
              </MenuButton>
            }
          />
        )}
          {onOpenTraffic && (
            <button type="button" className="ghost" aria-expanded={calls} onClick={() => { setToggleCalls(!calls); }}>
              {calls ? 'Hide calls' : 'Show calls'}
            </button>
          )}
        </div>
        {panel !== null && panel.kind === 'add' ? (
          <div className="mocks-page">
            <AddRoutes
              backend={path}
              definition={data}
              tab={panel.tab}
              {...(panel.curl === undefined ? {} : { curl: panel.curl })}
              onTab={(tab) => { setPanel({ kind: 'add', tab, ...(tab === 'curl' && panel.curl !== undefined ? { curl: panel.curl } : {}) }); }}
              onClose={() => {
                open.drop(newRouteKey(path));
                setPanel(null);
              }}
              onAdded={(id) => { void added(id, newRouteKey(path)); }}
              onImported={(result) => {
                setPanel(null);
                const { added: news, removed, taken, merged } = result.applied;
                addToast({ message: `Imported: ${String(news.length)} added, ${String(taken.length + merged.length)} changed, ${String(removed.length)} removed.` });
                void refresh().then(() => {
                  if (open.tabs.length === 0 && news[0] !== undefined) open.open(news[0]);
                });
              }}
            />
          </div>
        ) : panel !== null ? (
          <div className="mocks-page">
            <CopyRoute
              backend={path}
              definition={data}
              endpoint={panel.endpoint}
              onClose={() => {
                open.drop(newRouteKey(path, panel.endpoint.id));
                setPanel(null);
              }}
              onSaved={(id) => { void added(id, newRouteKey(path, panel.endpoint.id)); }}
            />
          </div>
        ) : endpoints.length === 0 ? (
          <div className="mocks-empty">
            <EmptyState
              icon={<span className="mocks-empty-icon">◇</span>}
              title="Nothing is mocked yet"
              text="Import an OpenAPI file, a Postman collection or a HAR, and every operation becomes a route with its example responses."
              {...(canWrite
                ? {
                    primaryAction: { label: 'Import a file…', onClick: () => { addRoutes('import'); } },
                    secondaryAction: { label: 'New route', onClick: () => { addRoutes('new'); } },
                  }
                : {})}
            />
          </div>
        ) : selected === undefined ? (
          <div className="mocks-empty">
            <EmptyState
              title="No route is open"
              text="Each route opens in a tab, so you can work on several at once."
              primaryAction={{ label: 'Open a route…', onClick: findRoute }}
              {...(canWrite ? { secondaryAction: { label: 'New route…', onClick: () => { addRoutes('new'); } } } : {})}
            />
          </div>
        ) : (
          <TabPanel key={selected.id} groupId={TAB_GROUP} tabId={selected.id} active>
            <DraftNotice backend={path} endpoint={selected} collections={data.collections ?? []} />
            <RouteDetail
              key={selected.id}
              backend={path}
              endpoint={selected}
              facts={factsText(factsOf(selected, scenarios.data?.active, stats.data?.endpoints), trust.blocked && selected.type === 'handler')}
              definition={data}
              scenarios={scenarios.data}
              spec={spec}
              origin={origin}
              tab={open.viewFor(selected.id)}
              onTab={(tab) => { open.setView(selected.id, tab); }}
              split={view.split}
              onSplit={(split) => { keep({ split }); }}
              sendPending={(askedSend ?? pendingSend) === selected.id}
              onSendStarted={sendStarted}
              canWrite={canWrite}
              addressRef={address}
              onSaved={refresh}
              onDiscardForm={() => {
                open.drop(draftKeys(path, selected.id).form);
                open.settle();
              }}
              onFormSaved={() => {
                void refresh().then(() => {
                  open.drop(draftKeys(path, selected.id).form);
                  open.settle();
                  addToast({ message: `Saved ${routeName(selected)}.` });
                });
              }}
              onImport={() => { addRoutes('import'); }}
              {...(onOpenTable === undefined ? {} : { onOpenTable })}
              {...(onOpenUsers === undefined ? {} : { onOpenUsers })}
              {...(onOpenTraffic === undefined ? {} : { onOpenTraffic })}
              {...(onOpenRequests === undefined ? {} : { onOpenRequests })}
            />
          </TabPanel>
        )}
      </div>
      {onOpenTraffic && calls && <LiveCalls log={log} inspect={onOpenTraffic} />}
      {open.question}
      <ContextMenu
        label={menu === null ? 'Route actions' : `Actions for ${menu.endpoint.method} ${menu.endpoint.path}`}
        items={menu === null ? [] : menuItems(menu.endpoint)}
        position={menu?.position ?? null}
        returnFocus={menu?.returnFocus}
        onClose={() => {
          setMenu(null);
        }}
      />
    </div>
  );
}
