/**
 * A backend's own places: the bar in its order, then Settings, which opens from More. `mocks` is Routes and `runner` is
 * Requests: they keep the ids they had before their names changed, because saved windows use them.
 */
export const PLACES = ['mocks', 'history', 'traffic', 'simulate', 'data', 'content', 'runner', 'settings'] as const;
export type Place = (typeof PLACES)[number];
/** Pages that belong to no single backend. They open from More, and Help from the foot of the bar. */
export const AREAS = ['agents', 'share', 'whats-new', 'about', 'help'] as const;
export type Area = (typeof AREAS)[number];
/** Everywhere the window can go: the Workspace, a place of a backend, or a page of its own. */
export type Destination = 'home' | Place | Area;
export type Route =
  | { kind: 'home' }
  | { kind: 'place'; backend: string; place: Place }
  | { kind: 'area'; area: Area };
/**
 * What a person left open in Routes of one backend (T17.W3a). `folded` has the ids of the folders that are folded, and
 * `split` is how much of the height the request has above the response, in percent (T17.W3b).
 */
export type RoutesView = Readonly<{ tabs: readonly string[]; active: string | null; folded: readonly string[]; width: number; split: number }>;
export const SPLIT = { min: 20, max: 80, usual: 50 } as const;
/**
 * Where the window is, kept between starts. Version 3 came with the bar (T17.W2), version 4 with the route tabs and
 * version 5 with the response below the request (T17.W3b).
 */
export type SignalState = Readonly<{
  version: 5;
  route: Route;
  recentBackends: readonly string[];
  lastPlace: Readonly<Record<string, Place>>;
  /** By backend. One that is not here never had Routes open. */
  routes: Readonly<Record<string, RoutesView>>;
}>;
export const SIGNAL_STORAGE_KEY = 'mockrain.signal.v5';
const V4_KEY = 'mockrain.signal.v4';
const V3_KEY = 'mockrain.signal.v3';
const V2_KEY = 'mockrain.signal.v2';
/** The width of the sidebar that the bar replaced. */
const OLD_WIDTH_KEY = 'mockrain.rail';
const STUDIO_KEY = 'studio.ui.v1';
const STUDIO_HOME = 'studio://home';
/** Version 2 had Data and content as one place, which opened on the tables, and still read three older names. */
const V2_PLACES: Readonly<Record<string, Place>> = { content: 'data', endpoints: 'mocks', requests: 'mocks' };

export const initialSignalState = (): SignalState => ({ version: 5, route: { kind: 'home' }, recentBackends: [], lastPlace: {}, routes: {} });
export type SignalAction =
  | { type: 'home' }
  | { type: 'open'; backend: string; place?: Place }
  | { type: 'place'; place: Place }
  | { type: 'area'; area: Area }
  | { type: 'routes'; backend: string; update: (view: RoutesView | undefined) => RoutesView }
  | { type: 'forget'; backend: string };
const without = <T>(entries: Readonly<Record<string, T>>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(entries).filter(([name]) => name !== key));
export function signalReducer(state: SignalState, action: SignalAction): SignalState {
  switch (action.type) {
    case 'home':
      return { ...state, route: { kind: 'home' } };
    case 'area':
      return { ...state, route: { kind: 'area', area: action.area } };
    case 'open': {
      const place = action.place ?? state.lastPlace[action.backend] ?? 'mocks';
      return {
        ...state,
        route: { kind: 'place', backend: action.backend, place },
        recentBackends: [action.backend, ...state.recentBackends.filter((path) => path !== action.backend)].slice(0, 8),
        lastPlace: { ...state.lastPlace, [action.backend]: place },
      };
    }
    case 'place':
      return state.route.kind !== 'place'
        ? state
        : signalReducer(state, { type: 'open', backend: state.route.backend, place: action.place });
    case 'routes': {
      const before = state.routes[action.backend];
      const view = action.update(before);
      return view === before ? state : { ...state, routes: { ...state.routes, [action.backend]: view } };
    }
    case 'forget':
      return {
        ...state,
        route: state.route.kind === 'place' && state.route.backend === action.backend ? { kind: 'home' } : state.route,
        recentBackends: state.recentBackends.filter((path) => path !== action.backend),
        lastPlace: without(state.lastPlace, action.backend),
        routes: without(state.routes, action.backend),
      };
  }
}
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPlace = (value: unknown): value is Place => PLACES.some((place) => place === value);
const isArea = (value: unknown): value is Area => AREAS.some((area) => area === value);
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every((path: unknown) => typeof path === 'string' && path.length > 0) &&
  new Set(value).size === value.length;
const isView = (value: unknown): value is RoutesView =>
  record(value) &&
  strings(value.tabs) &&
  (value.active === null || typeof value.active === 'string') &&
  strings(value.folded) &&
  typeof value.width === 'number' &&
  Number.isFinite(value.width) &&
  typeof value.split === 'number' &&
  Number.isFinite(value.split);
/** The entries that can be read. A damaged one costs the open tabs of its backend and nothing else. */
const viewsOf = (value: unknown): Record<string, RoutesView> =>
  record(value) ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, RoutesView] => isView(entry[1]))) : {};
/** A saved version 5 value, or null when it is not one. */
function read5(value: unknown): SignalState | null {
  const readable = record(value) ? { ...value, routes: viewsOf(value.routes) } : value;
  return valid(readable) ? readable : null;
}
function valid(value: unknown): value is SignalState {
  if (!record(value) || value.version !== 5 || !record(value.route)) return false;
  const route = value.route;
  return (
    (route.kind === 'home' ||
      (route.kind === 'area' && isArea(route.area)) ||
      (route.kind === 'place' && typeof route.backend === 'string' && route.backend.length > 0 && isPlace(route.place))) &&
    strings(value.recentBackends) &&
    value.recentBackends.length <= 8 &&
    record(value.lastPlace) &&
    Object.values(value.lastPlace).every(isPlace)
  );
}
/** Version 4 had no response below the request. */
const fromV4 = (value: unknown): unknown => {
  if (!record(value) || value.version !== 4) return null;
  const routes = record(value.routes) ? Object.entries(value.routes) : [];
  return { ...value, version: 5, routes: Object.fromEntries(routes.map(([path, view]) => [path, record(view) ? { ...view, split: SPLIT.usual } : view])) };
};
/** Version 3 had no open routes. */
const fromV3 = (value: unknown): unknown => (record(value) && value.version === 3 ? { ...value, version: 4, routes: {} } : null);
/** Version 2 as a version 3 value. Anything it does not know is left for `valid` to refuse. */
function fromV2(value: unknown): unknown {
  if (!record(value) || value.version !== 2 || !record(value.route)) return null;
  const { route, recentBackends, lastPlace } = value;
  const now = (place: unknown) => (typeof place === 'string' && Object.hasOwn(V2_PLACES, place) ? V2_PLACES[place] : place);
  return {
    version: 3,
    route:
      route.kind === 'place'
        ? { kind: 'place', backend: route.backend, place: now(route.place) }
        : // Requests was a page of its own until it got its screen, and belongs to a backend now.
          route.kind === 'area' && route.area === 'requests'
          ? { kind: 'home' }
          : route,
    recentBackends,
    lastPlace: record(lastPlace) ? Object.fromEntries(Object.entries(lastPlace).map(([path, place]) => [path, now(place)])) : lastPlace,
  };
}
/** What Studio, the app before this window, kept. */
function fromStudio(old: unknown): SignalState {
  const state = initialSignalState();
  if (!record(old) || old.version !== 1 || typeof old.activeProject !== 'string' || old.activeProject.length === 0 || !strings(old.recentProjects)) return state;
  const opened = old.activeProject === STUDIO_HOME ? state : signalReducer(state, { type: 'open', backend: old.activeProject });
  return { ...opened, recentBackends: old.recentProjects.filter((path) => path !== STUDIO_HOME).slice(0, 8) };
}
/**
 * Saves the window's state. Two windows share one storage, so with `before`, the state this window saved last, only the
 * open routes that this window changed are written. For the rest of the state the last window that saves wins.
 */
export function saveSignalState(state: SignalState, storage?: StoragePort, before?: SignalState): void {
  try {
    const target = storage ?? window.localStorage;
    let { routes } = state;
    if (before !== undefined) {
      const stored = JSON.parse(target.getItem(SIGNAL_STORAGE_KEY) ?? 'null') as unknown;
      const changed = Object.keys({ ...before.routes, ...state.routes }).filter((path) => before.routes[path] !== state.routes[path]);
      const others = Object.entries(viewsOf(record(stored) ? stored.routes : null)).filter(([path]) => !changed.includes(path));
      routes = Object.fromEntries([...others, ...Object.entries(state.routes).filter(([path]) => changed.includes(path))]);
    }
    target.setItem(SIGNAL_STORAGE_KEY, JSON.stringify({ ...state, routes }));
  } catch {
    /* Storage must never block navigation. */
  }
}
export function loadSignalState(storage?: StoragePort): SignalState {
  try {
    const source = storage ?? window.localStorage;
    const read = (key: string): unknown => JSON.parse(source.getItem(key) ?? 'null');
    if (source.getItem(SIGNAL_STORAGE_KEY) !== null) return read5(read(SIGNAL_STORAGE_KEY)) ?? initialSignalState();
    const before =
      source.getItem(V4_KEY) !== null
        ? fromV4(read(V4_KEY))
        : source.getItem(V3_KEY) !== null
          ? fromV4(fromV3(read(V3_KEY)))
          : source.getItem(V2_KEY) !== null
            ? fromV4(fromV3(fromV2(read(V2_KEY))))
            : fromStudio(read(STUDIO_KEY));
    const state = read5(before) ?? initialSignalState();
    saveSignalState(state, source);
    source.removeItem(OLD_WIDTH_KEY);
    return state;
  } catch {
    return initialSignalState();
  }
}
