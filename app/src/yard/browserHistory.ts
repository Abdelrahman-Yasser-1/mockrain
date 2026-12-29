import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react';

import { viewOf } from '../mocks/routeTabs';
import { AREAS, PLACES, signalReducer, type Route, type SignalState } from './signalStore';

export type Page = { route: Route; item?: string };
type Entry = { mockrain: string; position: number };
type Visit = { page: Page; entry: Entry };

function readEntry(value: unknown): Entry | undefined {
  if (!value || typeof value !== 'object' || !('mockrain' in value) || !('position' in value)) return;
  if (typeof value.mockrain === 'string' && typeof value.position === 'number' && Number.isSafeInteger(value.position))
    return { mockrain: value.mockrain, position: value.position };
}

function readPage(raw: string): Page | undefined {
  const page = JSON.parse(raw) as Page;
  if (page.item !== undefined && typeof page.item !== 'string') return;
  const route = page.route;
  if (route.kind === 'home' || (route.kind === 'area' && AREAS.includes(route.area)) ||
    (route.kind === 'place' && typeof route.backend === 'string' && PLACES.includes(route.place))) return page;
}

export function restorePage(state: SignalState, { route, item }: Page): SignalState {
  if (route.kind === 'home') return signalReducer(state, { type: 'home' });
  if (route.kind === 'area') return signalReducer(state, { type: 'area', area: route.area });
  const next = signalReducer(state, { type: 'open', backend: route.backend, place: route.place });
  if (route.place !== 'mocks' || item === undefined) return next;
  return signalReducer(next, { type: 'routes', backend: route.backend, update: kept => {
    const view = viewOf(kept, []);
    const tabs = item && !view.tabs.includes(item) ? [...view.tabs, item] : view.tabs;
    return { ...view, tabs, active: item || null };
  } });
}

const same = (a: Route, b: Route) => JSON.stringify(a) === JSON.stringify(b);
const storageName = (entry: Entry) => `mockrain.page.${entry.mockrain}.${String(entry.position)}`;

/** Only an opaque stack id and offset go to the browser. Tab-local storage survives reload.
 * Keep the confirmed cursor separate from the browser cursor until the leave dialog resolves. */
class DashboardHistory {
  private readonly memory = new Map<string, Page>();
  private read(entry: Entry): Page | undefined {
    const name = storageName(entry);
    const cached = this.memory.get(name);
    if (cached) return cached;
    try {
      const raw = sessionStorage.getItem(name);
      if (raw) return readPage(raw);
    } catch { /* Storage can be disabled. */ }
    return undefined;
  }

  private initial(): Visit | undefined {
    const entry = readEntry(history.state);
    const page = entry && this.read(entry);
    return entry && page ? { entry, page } : undefined;
  }

  current = this.initial();
  private pending: Visit | undefined;
  private from: Visit | undefined;
  private resolving = this.current !== undefined;

  replaceMissing(route: Route) {
    this.show(route, undefined, true);
  }

  show(route: Route, item?: string, replace = false) {
    if (this.pending) return;
    const previous = this.current;
    const here = previous && same(previous.page.route, route);
    // A restored id can have disappeared. The screen resolves it against live data.
    const resolving = this.resolving && here;
    if (item !== undefined || !here) this.resolving = false;
    if (here && (item === undefined || previous.page.item === item)) return;
    // The first selection can arrive after the lazy screen or its data. Fill in that entry.
    const push = previous && !replace && !resolving && (!here || previous.page.item !== undefined);
    const entry = previous
      ? { ...previous.entry, position: previous.entry.position + (push ? 1 : 0) }
      : { mockrain: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'), position: 0 };
    const page = item === undefined ? { route } : { route, item };
    const name = storageName(entry);
    try { sessionStorage.setItem(name, JSON.stringify(page)); this.memory.delete(name); }
    catch { this.memory.set(name, page); }
    // WebGate handles setup before mounting the dashboard. Keep just the hosted path.
    const address = location.origin + location.pathname;
    if (push) history.pushState(entry, '', address);
    else history.replaceState(entry, '', address);
    this.current = { entry, page };
    if ((replace || resolving) && this.from) this.skipDuplicate(this.from, this.current);
    this.from = undefined;
  }

  /** A removed detail may resolve to the page we just left. Continue in the same direction. */
  private skipDuplicate(from: Visit, to: Visit) {
    if (!same(from.page.route, to.page.route) || from.page.item !== to.page.item) return false;
    const direction = Math.sign(to.entry.position - from.entry.position);
    if (direction > 0 || to.entry.position > 0) history.go(direction);
    return true;
  }

  listen(leave: (go: () => void) => void, restore: (page: Page) => void, cancel: () => void) {
    const pop = (event: PopStateEvent) => {
      const entry = readEntry(event.state);
      if (!entry || entry.mockrain !== this.current?.entry.mockrain) return;
      if (entry.position === this.current.entry.position) {
        if (this.pending) cancel();
        this.pending = undefined;
        return;
      }
      const page = this.read(entry) ?? { route: { kind: 'home' } };
      this.pending = { entry, page };
      leave(() => {
        if (!this.pending || !this.current) return;
        const from = this.current;
        this.current = this.pending;
        this.pending = undefined;
        if (this.skipDuplicate(from, this.current)) return;
        this.from = from;
        this.resolving = true;
        restore(this.current.page);
      });
    };
    window.addEventListener('popstate', pop);
    return () => { window.removeEventListener('popstate', pop); };
  }

  stay() {
    if (this.pending && this.current) history.go(this.current.entry.position - this.pending.entry.position);
    this.pending = undefined;
  }
}

type Selection = { initial: string | undefined; select: (value: string) => void };
export const SelectionContext = createContext<Selection | null>(null);
export const useInitialItem = () => useContext(SelectionContext)?.initial;
export function usePageItem(value: string | undefined) {
  const selection = useContext(SelectionContext);
  useLayoutEffect(() => {
    if (value !== undefined) selection?.select(value);
  }, [selection, value]);
}

// Nested lists use only stable ids. Never pass labels, filters, form values or request URLs.
export const useInitialPath = () => useInitialItem()?.split('\0') ?? [];
export function usePagePath(ready: boolean, ...parts: string[]) {
  usePageItem(ready ? parts.join('\0') : undefined);
}

export function useDashboardHistory() {
  const [browser] = useState(() => import.meta.env.MODE === 'web' ? new DashboardHistory() : undefined);
  const [arrival, setArrival] = useState(() => browser?.current?.page);
  return { browser, arrival, setArrival };
}

export function useSelection(browser: DashboardHistory | undefined, route: Route, arrival: Page | undefined) {
  useLayoutEffect(() => { browser?.show(route); }, [browser, route]);
  return useMemo(() => browser ? {
    initial: arrival && same(arrival.route, route) ? arrival.item : undefined,
    select: (value: string) => { browser.show(route, value); },
  } : null, [browser, route, arrival]);
}
