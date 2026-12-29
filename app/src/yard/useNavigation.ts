import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { restorePage, useDashboardHistory, useSelection, type Page } from './browserHistory';
import type { BackendStatus, EndpointDef } from '../api/types';
import { openTab } from '../mocks/routeTabs';
import type { HandedEntry } from '../requests/model';
import type { SectionId } from '../settings/SettingsPage';
import { createEditors } from '../hooks/unsaved';
import {
  AREAS,
  loadSignalState,
  saveSignalState,
  signalReducer,
  type Area,
  type Destination,
  type Place,
  type RoutesView,
  type SignalAction,
  type SignalState,
} from './signalStore';

/** What Quick open asks Routes for: a route to open or to send, or the form for a new one. */
export type RouteAsk = Readonly<{ do: 'open' | 'send'; id: string } | { do: 'new' }>;
/** What a place was asked to show when it opened: a table, a section of Settings, a request, or something in Routes. */
type PlaceRequest = Readonly<
  | { place: 'data'; table: string }
  | { place: 'settings'; section: SectionId; seq: number }
  | { place: 'runner'; handed: HandedEntry }
  | { place: 'traffic'; entry: string }
  | { place: 'mocks'; ask: RouteAsk }
>;
const isArea = (id: Destination): id is Area => AREAS.some((area) => area === id);

/**
 * Where the window is and every way to somewhere else. The bar, More, Quick open, the menu and the shortcuts all go
 * through `go`, so they agree. A step that closes unsaved work waits for the person's answer (`leaving`).
 */
const navigate = (state: SignalState, action: SignalAction | { type: 'restore'; page: Page }) =>
  action.type === 'restore' ? restorePage(state, action.page) : signalReducer(state, action);

export function useNavigation(list: readonly BackendStatus[], ready = true) {
  const { browser, arrival, setArrival } = useDashboardHistory();
  const [visit, revisit] = useReducer((n: number) => n + 1, 0);
  const [state, move] = useReducer(navigate, arrival, page =>
    page ? restorePage(loadSignalState(), page) : loadSignalState());
  const selection = useSelection(browser, state.route, arrival);
  const [reading, setReading] = useState<string | null>(() =>
    arrival?.route.kind === 'area' && arrival.route.area === 'help' ? arrival.item || null : null);
  const [request, setRequest] = useState<PlaceRequest | null>(null);
  const [editors] = useState(createEditors);
  const [leaving, setLeaving] = useState<{ then: () => void } | null>(null);
  const saved = useRef(state);
  useEffect(() => {
    saveSignalState(state, undefined, saved.current);
    saved.current = state;
  }, [state]);

  const changeRoutes = useCallback((backend: string, update: (view: RoutesView | undefined) => RoutesView) => {
    move({ type: 'routes', backend, update });
  }, []);

  const { route } = state;
  const backend = route.kind === 'place' ? list.find((item) => item.path === route.backend) : undefined;
  const current: Destination = route.kind === 'place' ? route.place : route.kind === 'area' ? route.area : 'home';
  /** The backend a place opens on: the one in use, else the last one used, else the first. */
  const target =
    backend ??
    state.recentBackends.flatMap((path) => list.filter((item) => item.path === path))[0] ??
    list[0];

  /** Runs a step that closes the current screen, asking first when a record or an entry in it is not saved (T17.S8). */
  const leave = useCallback(
    (then: () => void) => {
      if (editors.count() > 0) setLeaving({ then });
      else then();
    },
    [editors],
  );
  useEffect(() => browser?.listen(leave, page => {
    setArrival(page);
    if (page.route.kind === 'area' && page.route.area === 'help') setReading(page.item || null);
    setRequest(null);
    revisit();
    move({ type: 'restore', page });
  }, () => { setLeaving(null); }), [browser, leave, setArrival]);
  useEffect(() => {
    if (browser && ready && route.kind === 'place' && !backend) {
      browser.replaceMissing({ kind: 'home' });
      move({ type: 'forget', backend: route.backend });
    }
  }, [browser, ready, route, backend]);
  const leavingContext = useMemo(() => ({ editors, leave }), [editors, leave]);
  /** Goes somewhere, with what the place there should show. `then` runs on arrival, so not when the person stays. */
  const travel = (action: SignalAction, next: PlaceRequest | null = null, then?: () => void) => {
    const to = signalReducer(state, action).route;
    const stays =
      to.kind === route.kind &&
      (to.kind !== 'place' || (route.kind === 'place' && to.place === route.place && to.backend === route.backend)) &&
      (to.kind !== 'area' || (route.kind === 'area' && to.area === route.area));
    const arrive = () => {
      setArrival(undefined);
      move(action);
      setRequest(next);
      then?.();
    };
    // Already there: the place keeps what it shows, with anything that is not saved in it.
    if (stays && next === null) then?.();
    else if (stays) arrive();
    else leave(arrive);
  };

  /** Opens a place, a page or the Workspace. With no backend to open a place on, it is the Workspace. */
  const go = (id: Destination, then?: () => void) => {
    if (id === 'home') travel({ type: 'home' }, null, then);
    else if (isArea(id)) travel({ type: 'area', area: id }, null, then);
    else if (target === undefined) travel({ type: 'home' }, null, then);
    else travel({ type: 'open', backend: target.path, place: id }, null, then);
  };
  return {
    state,
    selection,
    reading,
    setReading,
    visit,
    route,
    backend,
    current,
    target,
    go,
    /** Opens a backend in the place it was in last, or in the given one. */
    open: (path: string, place?: Place) => {
      travel({ type: 'open', backend: path, ...(place === undefined ? {} : { place }) });
    },
    /** Shows a backend that was just made in the Workspace, where its first step is. The bar opens its places on it. */
    showNew: (path: string, then: () => void) => {
      leave(() => {
        move({ type: 'open', backend: path });
        move({ type: 'home' });
        setRequest(null);
        then();
      });
    },
    /** Another backend in the same place (UX-1). From the Workspace or a page, the place it was in last. */
    switchTo: (path: string) => {
      travel({ type: 'open', backend: path, ...(route.kind === 'place' ? { place: route.place } : {}) });
    },
    /** A table of the backend in use, asked for by a route or by a file. */
    openTable: (table: string) => {
      if (backend) travel({ type: 'open', backend: backend.path, place: 'data' }, { place: 'data', table });
    },
    /** A section of Settings, also when Settings is open on another one. */
    openSettings: (section: SectionId, path = backend?.path) => {
      if (path === undefined) return;
      const seq = request?.place === 'settings' ? request.seq + 1 : 1;
      travel({ type: 'open', backend: path, place: 'settings' }, { place: 'settings', section, seq });
    },
    /** A sent request, opened or saved in Requests. */
    openRequest: (handed: HandedEntry) => {
      if (backend) travel({ type: 'open', backend: backend.path, place: 'runner' }, { place: 'runner', handed });
    },
    /** A request in Traffic, by its key in the list (`trafficKey`). */
    openTraffic: (entry: string) => {
      if (backend) travel({ type: 'open', backend: backend.path, place: 'traffic' }, { place: 'traffic', entry });
    },
    /**
     * Opens or sends a route, or starts a new one, on the backend that places open on. Routes takes the request at once, so
     * that a page that loads again does not do it again.
     */
    askRoutes: (ask: RouteAsk) => {
      if (target) travel({ type: 'open', backend: target.path, place: 'mocks' }, { place: 'mocks', ask });
    },
    /** Opens a route in its tab, without sending it. `endpoints` are the routes of the backend in use. */
    openRoute: (id: string, endpoints: readonly EndpointDef[]) => {
      if (!backend) return;
      travel({ type: 'open', backend: backend.path, place: 'mocks' }, null, () => {
        changeRoutes(backend.path, (view) => openTab(view, endpoints, id));
      });
    },
    requestTaken: () => {
      setRequest(null);
    },
    /** Changes what is open in Routes of a backend: its tabs, its folded folders and the width of its tree. */
    changeRoutes,
    /** The backend was removed from the list, so there is nothing left to ask about. */
    forget: (path: string) => {
      move({ type: 'forget', backend: path });
    },
    request,
    leave,
    leavingContext,
    /** Set while a step waits for the answer to "Leave without saving?". */
    leaving: leaving !== null,
    stay: () => {
      browser?.stay();
      setLeaving(null);
    },
    leaveNow: () => {
      setLeaving(null);
      leaving?.then();
    },
  };
}
export type Navigation = ReturnType<typeof useNavigation>;
