import { useCallback, useEffect, useEffectEvent, useRef, useState, type ClipboardEvent } from 'react';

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
import { ErrorNote } from '../ui/bits';
import { MenuButton } from '../ui/controls';
import { AddRoutes, EditRoute, isCurl, type AddTab } from './AddRoutes';
import { kindOf } from './kinds';
import { DraftNotice } from './DraftNotice';
import { draftKeys, newRouteKey } from './drafts';
import { RouteDetail } from './RouteDetail';
import { curlFor, endpointUrl, linkedSpec } from './routes';
import { factsOf, factsText } from './folders';
import { viewOf } from './routeTabs';
import { RouteTree } from './RouteTree';
import { routeName, TAB_GROUP, useRouteTabs, type KeptView } from './useRouteTabs';
import './mocks.css';
import { Skeleton } from '../ui/Skeleton';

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
  pane = { hidden: false },
  view: kept,
}: {
  backend: BackendStatus;
  onOpenTable?: (collection: string) => void;
  pane?: RoutesPane;
  /** The window keeps it between starts. Alone, the screen keeps it itself. */
  view?: KeptView;
}) {
  const path = backend.path;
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
  const [panel, setPanel] = useState<Panel | null>(null);
  const open = useRouteTabs(path, definition.data, keptView, panel === null ? undefined : () => { setPanel(null); });
  const filter = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  /** Counts the Sends from the menu: each one mounts a fresh Try it. */
  const [sends, setSends] = useState(0);
  /** The route a Send from the menu is waiting to send, until its Try it has sent it. */
  const [pendingSend, setPendingSend] = useState<string | null>(null);
  const sendStarted = useCallback(() => {
    setPendingSend(null);
  }, []);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  /** Counts the routes opened with Enter: each one takes the focus to its title. */
  const [toHeading, setToHeading] = useState(0);
  useEffect(() => {
    if (toHeading > 0) detailHeading.current?.focus();
  }, [toHeading]);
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

  const report = (error: unknown) => {
    addToast({ message: errorMessage(error), tone: 'error' });
  };
  if (definition.isError) return <ErrorNote error={definition.error} />;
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
  const openTab = (id: string) => {
    setPanel(null);
    open.open(id);
  };
  const send = (endpoint: EndpointDef) => {
    openTab(endpoint.id);
    open.setEdit(endpoint.id, false);
    open.setView(endpoint.id, 'try');
    setSends((count) => count + 1);
    setPendingSend(endpoint.id);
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
  /** Closes the tree when it lies over the page. The focus goes back to what opened it, or to the open tab. */
  const over = pane.over;
  const closeOver =
    over === undefined
      ? undefined
      : () => {
          over.onClose();
          open.settle();
        };
  const openRoute = (id: string, focus: boolean) => {
    openTab(id);
    if (closeOver !== undefined) closeOver();
    else if (focus) setToHeading((count) => count + 1);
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
        active={scenarios.data?.active}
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
        {endpoints.length === 0 ? null : (
          <Tabs
            id={TAB_GROUP}
            variant="underline"
            tabs={open.tabs.map((endpoint) => ({
              id: endpoint.id,
              title: endpoint.path,
              name: routeName(endpoint),
              icon: <span className={`mocks-method ${endpoint.method.toLowerCase()}`}>{endpoint.method === 'DELETE' ? 'DEL' : endpoint.method}</span>,
              dirty: open.changed(endpoint.id),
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
            <EditRoute
              backend={path}
              definition={data}
              mode={panel}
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
            {open.isEditing(selected.id) && canWrite ? (
              <EditRoute
                backend={path}
                definition={data}
                mode={{ kind: 'edit', endpoint: selected }}
                onClose={() => {
                  open.drop(draftKeys(path, selected.id).form);
                  open.setEdit(selected.id, false);
                }}
                onSaved={(id) => {
                  void refresh().then(() => {
                    open.drop(draftKeys(path, id).form);
                    open.setEdit(id, false);
                  });
                }}
              />
            ) : (
              <RouteDetail
                backend={path}
                endpoint={selected}
                facts={factsText(factsOf(selected, scenarios.data?.active, stats.data?.endpoints), trust.blocked && selected.type === 'handler')}
                definition={data}
                scenarios={scenarios.data}
                spec={spec}
                origin={origin}
                tab={open.viewFor(selected.id)}
                onTab={(tab) => { open.setView(selected.id, tab); }}
                sends={sends}
                sendPending={pendingSend === selected.id}
                onSendStarted={sendStarted}
                canWrite={canWrite}
                headingRef={detailHeading}
                onEdit={() => { open.setEdit(selected.id, true); }}
                onSaved={refresh}
                onImport={() => { addRoutes('import'); }}
                {...(onOpenTable === undefined ? {} : { onOpenTable })}
              />
            )}
          </TabPanel>
        )}
      </div>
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
