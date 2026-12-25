/**
 * A backend's own places: the bar in its order, then Settings, which opens from More. `mocks` is Routes and `runner` is
 * Requests: they keep the ids they had before their names changed, because saved windows use them.
 */
export const PLACES = ['mocks', 'history', 'traffic', 'simulate', 'data', 'content', 'runner', 'settings'] as const;
export type Place = (typeof PLACES)[number];
/** Pages that belong to no single backend. They open from More. */
export const AREAS = ['agents', 'share', 'whats-new', 'about'] as const;
export type Area = (typeof AREAS)[number];
/** Everywhere the window can go: the Workspace, a place of a backend, or a page of its own. */
export type Destination = 'home' | Place | Area;
export type Route =
  | { kind: 'home' }
  | { kind: 'place'; backend: string; place: Place }
  | { kind: 'area'; area: Area };
/** Where the window is, kept between starts. Version 3 came with the bar (T17.W2). */
export type SignalState = Readonly<{
  version: 3;
  route: Route;
  recentBackends: readonly string[];
  lastPlace: Readonly<Record<string, Place>>;
}>;
export const SIGNAL_STORAGE_KEY = 'mockrain.signal.v3';
const V2_KEY = 'mockrain.signal.v2';
/** The width of the sidebar that the bar replaced. */
const OLD_WIDTH_KEY = 'mockrain.rail';
const STUDIO_KEY = 'studio.ui.v1';
const STUDIO_HOME = 'studio://home';
/** Version 2 had Data and content as one place, which opened on the tables, and still read three older names. */
const V2_PLACES: Readonly<Record<string, Place>> = { content: 'data', endpoints: 'mocks', requests: 'mocks' };

export const initialSignalState = (): SignalState => ({ version: 3, route: { kind: 'home' }, recentBackends: [], lastPlace: {} });
export type SignalAction =
  | { type: 'home' }
  | { type: 'open'; backend: string; place?: Place }
  | { type: 'place'; place: Place }
  | { type: 'area'; area: Area }
  | { type: 'forget'; backend: string };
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
    case 'forget':
      return {
        ...state,
        route: state.route.kind === 'place' && state.route.backend === action.backend ? { kind: 'home' } : state.route,
        recentBackends: state.recentBackends.filter((path) => path !== action.backend),
        lastPlace: Object.fromEntries(Object.entries(state.lastPlace).filter(([path]) => path !== action.backend)),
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
function valid(value: unknown): value is SignalState {
  if (!record(value) || value.version !== 3 || !record(value.route)) return false;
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
export function saveSignalState(state: SignalState, storage?: StoragePort): void {
  try {
    (storage ?? window.localStorage).setItem(SIGNAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Storage must never block navigation. */
  }
}
export function loadSignalState(storage?: StoragePort): SignalState {
  try {
    const source = storage ?? window.localStorage;
    const read = (key: string): unknown => JSON.parse(source.getItem(key) ?? 'null');
    if (source.getItem(SIGNAL_STORAGE_KEY) !== null) {
      const value = read(SIGNAL_STORAGE_KEY);
      return valid(value) ? value : initialSignalState();
    }
    const before = source.getItem(V2_KEY) === null ? fromStudio(read(STUDIO_KEY)) : fromV2(read(V2_KEY));
    const state = valid(before) ? before : initialSignalState();
    saveSignalState(state, source);
    source.removeItem(OLD_WIDTH_KEY);
    return state;
  } catch {
    return initialSignalState();
  }
}
