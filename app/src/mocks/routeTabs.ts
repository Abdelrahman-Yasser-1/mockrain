import type { EndpointDef } from '../api/types';
import { SPLIT, type RoutesView } from '../yard/signalStore';
import { TREE_WIDTH } from './folders';

/** What the window kept for a backend, or undefined when Routes was never open there. */
type Kept = RoutesView | undefined;

/** The first visit to a backend opens its first route, so that the page is not empty. */
export const viewOf = (kept: Kept, endpoints: readonly EndpointDef[]): RoutesView =>
  kept ?? { tabs: endpoints.slice(0, 1).map((endpoint) => endpoint.id), active: endpoints[0]?.id ?? null, folded: [], width: TREE_WIDTH.usual, split: SPLIT.usual };

/** The tabs with a route that exists, and the active one (T17.W3a). When its route is gone, a neighbour takes its place. */
export function shownTabs(kept: Kept, endpoints: readonly EndpointDef[]): Readonly<{ tabs: readonly EndpointDef[]; active: EndpointDef | undefined }> {
  const { tabs, active } = viewOf(kept, endpoints);
  const byId = new Map(endpoints.map((endpoint) => [endpoint.id, endpoint]));
  const find = (ids: readonly string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const at = active === null ? 0 : Math.max(0, tabs.indexOf(active));
  return { tabs: find(tabs), active: find(tabs.slice(at))[0] ?? find(tabs.slice(0, at)).at(-1) };
}

/** The same view with only the tabs that show. A route that is gone leaves with the next change, not before: it can come back. */
function current(kept: Kept, endpoints: readonly EndpointDef[]): RoutesView {
  const { tabs, active } = shownTabs(kept, endpoints);
  return { ...viewOf(kept, endpoints), tabs: tabs.map((tab) => tab.id), active: active?.id ?? null };
}

export function putTab(kept: Kept, endpoints: readonly EndpointDef[], id: string, index: number): RoutesView {
  const view = current(kept, endpoints);
  return { ...view, tabs: view.tabs.includes(id) ? view.tabs : view.tabs.toSpliced(index, 0, id), active: id };
}
export const openTab = (kept: Kept, endpoints: readonly EndpointDef[], id: string): RoutesView => putTab(kept, endpoints, id, Number.MAX_SAFE_INTEGER);

export function closeTabs(kept: Kept, endpoints: readonly EndpointDef[], ids: readonly string[]): RoutesView {
  const view = current(kept, endpoints);
  const stays = (id: string) => !ids.includes(id);
  const at = view.active === null ? 0 : view.tabs.indexOf(view.active);
  return { ...view, tabs: view.tabs.filter(stays), active: view.tabs.slice(at).find(stays) ?? view.tabs.slice(0, at).findLast(stays) ?? null };
}

export const orderTabs = (kept: Kept, endpoints: readonly EndpointDef[], ids: readonly string[]): RoutesView => ({ ...current(kept, endpoints), tabs: ids });
