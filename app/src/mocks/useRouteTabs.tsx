import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';

import { adminGet, adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { Definition, EndpointDef, Scenarios } from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { tabWiring } from '../components/Tabs';
import { useToast } from '../components/Toast';
import { keys, useRefresh } from '../hooks/lb';
import { tabBeside, useTabCommands } from '../hooks/tabCommands';
import { useChangedDrafts, useDrafts } from '../hooks/useKeptDraft';
import { errorMessage } from '../lib/errors';
import type { RoutesView } from '../yard/signalStore';
import { applyDrafts, draftKeys, type EditedView, type RouteDrafts } from './drafts';
import { callKeys } from './useCalls';
import { kindOf } from './kinds';
import type { DetailTab } from './RouteDetail';
import { renamesOf } from './oneResponse';
import { closeTabs, openTab, orderTabs, putTab, shownTabs, viewOf } from './routeTabs';
import { ROUTE_GONE } from './useSaveRoute';

export const TAB_GROUP = 'mocks-open';
/** What is open in Routes of one backend, which the window keeps between starts. */
export type KeptView = Readonly<{ value: RoutesView | undefined; change: (update: (view: RoutesView | undefined) => RoutesView) => void }>;
export const routeName = (endpoint: Pick<EndpointDef, 'method' | 'path'>): string => `${endpoint.method} ${endpoint.path}`;
const NO_ROUTES: readonly EndpointDef[] = [];

/** The open routes (T17.W3a): their tabs, the view of each one, and their unsaved edits when a tab or a route goes away. */
export function useRouteTabs(
  backend: string,
  definition: Definition | undefined,
  kept: KeptView,
  /** Leaves the page that shows in place of the active tab, such as Add routes. Undefined while the tab itself shows. */
  leave?: () => void,
) {
  const api = useApi();
  const client = useQueryClient();
  const refresh = useRefresh(backend);
  const { addToast } = useToast();
  const drafts = useDrafts();
  const { value, change } = kept;
  const endpoints = definition?.endpoints ?? NO_ROUTES;
  const { tabs, active } = useMemo(() => shownTabs(value, endpoints), [value, endpoints]);

  const keysOf = (id: string) => Object.values(draftKeys(backend, id));
  const changedKeys = useChangedDrafts(tabs.flatMap((tab) => keysOf(tab.id)));
  const changed = (id: string) => keysOf(id).some((key) => changedKeys.has(key));

  /** The view of each tab. A new tab starts on the one picked last, and a GraphQL, live or capture route on its own. */
  const [views, setViews] = useState<Readonly<Record<string, DetailTab | null>>>({});
  const [lastView, setLastView] = useState<DetailTab | null>(null);
  const viewFor = (id: string): DetailTab | null => {
    const endpoint = endpoints.find((item) => item.id === id);
    return views[id] ?? (endpoint !== undefined && kindOf(endpoint) !== null ? 'kind' : lastView);
  };
  const setView = (id: string, view: DetailTab) => {
    setViews((current) => ({ ...current, [id]: view }));
    setLastView(view);
  };
  const forgetViews = (ids: readonly string[]) => {
    setViews((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.includes(id))));
  };

  /** After a step that can take the focused element away, the focus goes to the active tab, or to the + without one. */
  const [settled, setSettled] = useState(0);
  const settle = () => { setSettled((count) => count + 1); };
  const toTab = useEffectEvent(() => {
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    const tab = active === undefined ? null : document.getElementById(tabWiring(TAB_GROUP, active.id).tabId);
    (tab ?? document.querySelector<HTMLElement>('.mocks-tab-add'))?.focus();
  });
  useEffect(() => {
    if (settled > 0) toTab();
  }, [settled]);

  /** The routes as they were read last. A step that waited for the backend cannot trust the ones it started with. */
  const latest = () => client.getQueryData<Definition>(keys.admin(backend, '/definition'))?.endpoints ?? [];
  const open = (id: string) => {
    // The view of a tab is its own from now on, also when it only followed the last one picked.
    setViews((current) => {
      const own = (tab: string) => ({ [tab]: current[tab] ?? viewFor(tab) });
      return { ...current, ...(active === undefined ? {} : own(active.id)), ...own(id) };
    });
    change((view) => openTab(view, latest(), id));
  };
  /** The call of a route and its response are kept for as long as its tab is open. Nothing saves them, so nothing asks. */
  const forgetCalls = (ids: readonly string[]) => drafts.take(ids.flatMap((id) => Object.values(callKeys(backend, id))));
  const closeNow = (ids: readonly string[]) => {
    change((view) => closeTabs(view, latest(), ids));
    forgetViews(ids);
    forgetCalls(ids);
    settle();
  };

  const [asking, setAsking] = useState<readonly string[] | null>(null);
  const close = (ids: readonly string[]) => {
    if (ids.some(changed)) setAsking(ids);
    else closeNow(ids);
  };
  useTabCommands(asking === null ? tabs.length : 0, {
    close: () => {
      if (leave !== undefined) leave();
      else if (active !== undefined) close([active.id]);
    },
    step: (by) => {
      const next = tabBeside(tabs.map((tab) => tab.id), leave === undefined ? (active?.id ?? null) : null, by);
      if (next === null) return;
      leave?.();
      open(next);
      settle();
    },
  });
  const read = (id: string): RouteDrafts => {
    const names = draftKeys(backend, id);
    return {
      form: drafts.read(names.form) as RouteDrafts['form'],
      request: drafts.read(names.request) as RouteDrafts['request'],
      responses: drafts.read(names.responses) as RouteDrafts['responses'],
    };
  };
  const show = (id: string, view: EditedView) => {
    setView(id, view);
    open(id);
  };
  /** Saves every edited route with one request each. A tab whose edits could not be saved stays, on the view that has them. */
  const saveAndClose = async (ids: readonly string[]) => {
    const failed: { endpoint: EndpointDef; view: EditedView; why: string }[] = [];
    const saved: EndpointDef[] = [];
    for (const endpoint of tabs.filter((tab) => ids.includes(tab.id) && changed(tab.id))) {
      const mine = read(endpoint.id);
      try {
        // The route as it is in the file now, because somebody else can have saved it since this window read it.
        const now = await adminGet<Definition>(api, backend, '/definition');
        const current = now.endpoints?.find((item) => item.id === endpoint.id);
        if (current === undefined) throw new Error(ROUTE_GONE);
        const result = applyDrafts(current, mine, now.collections ?? []);
        if ('problem' in result) {
          failed.push({ endpoint, view: result.view, why: result.problem });
          continue;
        }
        await adminSend(api, backend, 'PUT', `/endpoints/${encodeURIComponent(endpoint.id)}`, result.endpoint);
        saved.push(endpoint);
        // The active response is known by its name, so one with a new name is chosen again.
        const { active: chosen } = await adminGet<Scenarios>(api, backend, '/scenarios');
        const renamed = (mine.responses === null ? [] : renamesOf(mine.responses)).find(([old]) => old === chosen[endpoint.id]);
        if (renamed !== undefined) await adminSend(api, backend, 'PUT', `/scenarios/${encodeURIComponent(endpoint.id)}`, { name: renamed[1] });
      } catch (error) {
        failed.push({ endpoint, view: mine.form !== null ? 'settings' : mine.request !== null ? 'rules' : 'mock', why: errorMessage(error) });
      }
    }
    if (saved.length > 0) await refresh();
    const stays = failed.map((item) => item.endpoint.id);
    const goes = ids.filter((id) => !stays.includes(id));
    drafts.take(goes.flatMap(keysOf));
    closeNow(goes);
    for (const { endpoint, why } of failed) addToast({ message: `${routeName(endpoint)} was not saved. ${why}`, tone: 'error', duration: 8000 });
    if (failed[0] !== undefined) show(failed[0].endpoint.id, failed[0].view);
    if (saved.length > 0) addToast({ message: saved.length === 1 ? `Saved ${saved.map(routeName).join('')}.` : `Saved ${String(saved.length)} routes.` });
  };

  /** Puts back a route that was deleted, with its edits, and its tab where it was. */
  const bringBack = async (endpoint: EndpointDef, taken: ReadonlyMap<string, unknown>, index: number) => {
    try {
      await adminSend(api, backend, 'POST', '/endpoints', endpoint);
    } catch (error) {
      // The route and its edits are only here now, so the way back stays open.
      addToast({ message: errorMessage(error), tone: 'error', duration: 12_000, undo: { label: 'Try again', onClick: () => { void bringBack(endpoint, taken, index); } } });
      return;
    }
    drafts.put(taken);
    await refresh();
    if (index >= 0) change((view) => putTab(view, latest(), endpoint.id, index));
  };
  const remove = async (endpoint: EndpointDef) => {
    try {
      await adminSend(api, backend, 'DELETE', `/endpoints/${encodeURIComponent(endpoint.id)}`);
    } catch (error) {
      addToast({ message: errorMessage(error), tone: 'error' });
      return;
    }
    const index = tabs.findIndex((tab) => tab.id === endpoint.id);
    const taken = drafts.take([...keysOf(endpoint.id), callKeys(backend, endpoint.id).call]);
    if (index >= 0) closeNow([endpoint.id]);
    await refresh();
    addToast({
      message: `Deleted ${routeName(endpoint)}.`,
      duration: 8000,
      undo: { label: 'Undo', onClick: () => { void bringBack(endpoint, taken, index); } },
    });
  };

  // A route that another window, an agent or a changed file took away. Its unsaved edits are not dropped without a word.
  const before = useRef(definition?.endpoints);
  const lookForGone = useEffectEvent((now: readonly EndpointDef[]) => {
    const saved = viewOf(value, now).tabs;
    for (const id of saved.filter((tab) => !now.some((item) => item.id === tab))) {
      const edits = drafts.take(keysOf(id));
      const taken = new Map([...edits, ...forgetCalls([id])].filter(([key]) => key !== callKeys(backend, id).last));
      if (edits.size === 0) continue;
      const endpoint = before.current?.find((item) => item.id === id);
      addToast(
        endpoint === undefined
          ? { message: 'A route you were editing was deleted somewhere else, so its unsaved edits are gone.', duration: 12_000 }
          : {
              message: `${routeName(endpoint)} was deleted somewhere else. You had unsaved edits in it.`,
              duration: 12_000,
              undo: { label: 'Undo', onClick: () => { void bringBack(endpoint, taken, saved.indexOf(id)); } },
            },
      );
    }
  });
  useEffect(() => {
    if (definition?.endpoints === undefined) return;
    lookForGone(definition.endpoints);
    before.current = definition.endpoints;
  }, [definition?.endpoints]);

  const edited = asking === null ? [] : tabs.filter((tab) => asking.includes(tab.id) && changed(tab.id));
  const question: ReactNode = (
    <ConfirmDialog
      open={asking !== null}
      title={edited.length === 1 ? `Save the changes to ${edited.map(routeName).join('')}?` : `Save the changes to ${String(edited.length)} routes?`}
      description={`${edited.length === 1 ? 'This tab has' : 'These tabs have'} edits that are not saved. Discard deletes the edits.`}
      confirmLabel="Save"
      cancelLabel="Cancel"
      alternative={{
        label: 'Discard',
        danger: true,
        onSelect: () => {
          const ids = asking ?? [];
          setAsking(null);
          drafts.take(ids.flatMap(keysOf));
          closeNow(ids);
        },
      }}
      onConfirm={() => {
        const ids = asking ?? [];
        setAsking(null);
        void saveAndClose(ids);
      }}
      onCancel={() => { setAsking(null); }}
    />
  );

  return {
    tabs,
    active,
    changed,
    viewFor,
    setView,
    open,
    close,
    remove,
    settle,
    question,
    order: (ids: readonly string[]) => { change((view) => orderTabs(view, latest(), ids)); },
    /** Drops the draft of a form that was saved or cancelled. */
    drop: (key: string) => { drafts.take([key]); },
  };
}
export type RouteTabs = ReturnType<typeof useRouteTabs>;
