import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ClipboardEvent } from 'react';

import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import { atLeast } from '../api/team';
import type { BackendStatus, Definition, EndpointDef, Scenarios, Stats } from '../api/types';
import type { RoutesView } from '../yard/signalStore';
import { ContextMenu, type MenuItem, type MenuPosition } from '../components/ContextMenu';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';
import { useAdminQuery, useRefresh } from '../hooks/lb';
import { useMe, useRole } from '../hooks/team';
import { useTrust } from '../hooks/trust';
import { errorMessage } from '../lib/errors';
import { ErrorNote } from '../ui/bits';
import { AddRoutes, EditRoute, isCurl, type AddTab } from './AddRoutes';
import { kindOf } from './kinds';
import { RouteDetail, type DetailTab } from './RouteDetail';
import { curlFor, endpointUrl, linkedSpec } from './routes';
import { factsOf, factsText, TREE_WIDTH } from './folders';
import { RouteTree } from './RouteTree';
import './mocks.css';
import { Skeleton } from '../ui/Skeleton';

/** What the main column shows instead of the selected route: Add routes on one of its tabs, or a route's Edit or Duplicate form. */
type Panel = { kind: 'add'; tab: AddTab; curl?: string } | { kind: 'edit' | 'copy'; endpoint: EndpointDef };
type Menu = { endpoint: EndpointDef; position: MenuPosition; returnFocus: HTMLElement };

const NOTHING_OPEN: RoutesView = { tabs: [], active: null, folded: [], width: TREE_WIDTH.usual };

/** Where the tree of routes shows. The window owns it, because its header has the button (T17.W3a). */
export type RoutesPane = Readonly<{
  hidden: boolean;
  /** In a narrow window the tree opens over the page. */
  over?: Readonly<{ open: boolean; onClose: () => void }>;
}>;
/**
 * The Mocks place (E1, E2, E8): the routes of a running backend with their hits and last status, and the selected route
 * beside them, or Add routes (E6) in its place. Pasting a cURL command in Mocks opens Add routes on Paste cURL, already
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
  /** What is open in Routes of this backend, which the window keeps between starts. Alone, the screen keeps it itself. */
  view?: Readonly<{ value: RoutesView | undefined; change: (update: (view: RoutesView | undefined) => RoutesView) => void }>;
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
  const [chosen, setChosen] = useState<string | null>(null);
  const [own, setOwn] = useState<RoutesView>();
  const view = (kept === undefined ? own : kept.value) ?? NOTHING_OPEN;
  const keep = (part: Partial<RoutesView>) => {
    (kept?.change ?? setOwn)((current) => ({ ...(current ?? NOTHING_OPEN), ...part }));
  };
  const filter = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  /** The view picked; null shows the route's first view (its own view for a GraphQL, live or capture route). */
  const [tab, setTab] = useState<DetailTab | null>(null);
  /** Counts the Sends from the menu: each one mounts a fresh Try it. */
  const [sends, setSends] = useState(0);
  /** The route a Send from the menu is waiting to send, until its Try it has sent it. */
  const [pendingSend, setPendingSend] = useState<string | null>(null);
  const sendStarted = useCallback(() => {
    setPendingSend(null);
  }, []);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const canWrite = atLeast(role, 'editor');
  const leaveOver = useEffectEvent(() => pane.over?.onClose());
  // The tree over the page belongs to this visit: coming back to Routes starts without it.
  useEffect(() => () => { leaveOver(); }, []);

  const report = (error: unknown) => {
    addToast({ message: errorMessage(error), tone: 'error' });
  };
  const restore = useMutation({
    mutationFn: (endpoint: EndpointDef) => adminSend(api, path, 'POST', '/endpoints', endpoint),
    onSuccess: async (_value, endpoint) => {
      setChosen(endpoint.id);
      await refresh();
    },
    onError: report,
  });
  const remove = useMutation({
    mutationFn: (endpoint: EndpointDef) => adminSend(api, path, 'DELETE', `/endpoints/${encodeURIComponent(endpoint.id)}`),
    onSuccess: async (_value, endpoint) => {
      await refresh();
      addToast({
        message: `Deleted ${endpoint.method} ${endpoint.path}.`,
        duration: 8000,
        undo: {
          label: 'Undo',
          onClick: () => {
            restore.mutate(endpoint);
          },
        },
      });
    },
    onError: report,
  });

  if (definition.isError) return <ErrorNote error={definition.error} />;
  if (definition.data === undefined) return <Skeleton label="Reading the routes" variant="list" />;
  const data = definition.data;
  const endpoints = data.endpoints ?? [];
  const selected = endpoints.find((endpoint) => endpoint.id === chosen) ?? endpoints[0];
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
  /** Selects a route; a GraphQL, live or capture route opens on its own view. */
  const select = (endpoint: EndpointDef | undefined) => {
    if (endpoint !== undefined && endpoint.id !== selected?.id && kindOf(endpoint) !== null) setTab('kind');
    setChosen(endpoint?.id ?? null);
  };
  const send = (endpoint: EndpointDef) => {
    setChosen(endpoint.id);
    setSends((count) => count + 1);
    setPendingSend(endpoint.id);
    setTab('try');
  };
  const removeRoute = (endpoint: EndpointDef) => {
    if (panel !== null && panel.kind !== 'add' && panel.endpoint.id === endpoint.id) setPanel(null);
    const index = endpoints.indexOf(endpoint);
    const next = endpoints[index + 1] ?? endpoints[index - 1];
    if (selected?.id === endpoint.id) select(next);
    remove.mutate(endpoint);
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
  /** Leaves the tree when it lies over the page, once something was chosen in it. */
  const closeOver = pane.over?.onClose;
  const openRoute = (id: string, focus: boolean) => {
    const endpoint = endpoints.find((item) => item.id === id);
    if (endpoint === undefined) return;
    select(endpoint);
    if (closeOver !== undefined) closeOver();
    else if (focus) detailHeading.current?.focus();
  };

  const addRoutes = (tab: AddTab) => {
    setPanel({ kind: 'add', tab });
    closeOver?.();
  };
  const saved = (id: string) => {
    setPanel(null);
    setChosen(id);
    void refresh();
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
        over={pane.over}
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
        {panel !== null && panel.kind === 'add' ? (
          <AddRoutes
            backend={path}
            definition={data}
            tab={panel.tab}
            {...(panel.curl === undefined ? {} : { curl: panel.curl })}
            onTab={(tab) => { setPanel({ kind: 'add', tab, ...(tab === 'curl' && panel.curl !== undefined ? { curl: panel.curl } : {}) }); }}
            onClose={() => { setPanel(null); }}
            onAdded={saved}
            onImported={(result) => {
              setPanel(null);
              const { added, removed, taken, merged } = result.applied;
              addToast({ message: `Imported: ${String(added.length)} added, ${String(taken.length + merged.length)} changed, ${String(removed.length)} removed.` });
              void refresh();
            }}
          />
        ) : panel !== null ? (
          <EditRoute backend={path} definition={data} mode={panel} onClose={() => { setPanel(null); }} onSaved={saved} />
        ) : selected === undefined ? (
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
        ) : (
          <RouteDetail
            backend={path}
            endpoint={selected}
            facts={factsText(factsOf(selected, scenarios.data?.active, stats.data?.endpoints), trust.blocked && selected.type === 'handler')}
            definition={data}
            scenarios={scenarios.data}
            spec={spec}
            origin={origin}
            tab={tab}
            onTab={setTab}
            sends={sends}
            sendPending={pendingSend === selected.id}
            onSendStarted={sendStarted}
            canWrite={canWrite}
            headingRef={detailHeading}
            onEdit={() => { setPanel({ kind: 'edit', endpoint: selected }); }}
            onSaved={refresh}
            onImport={() => { addRoutes('import'); }}
            {...(onOpenTable === undefined ? {} : { onOpenTable })}
          />
        )}
      </div>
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
