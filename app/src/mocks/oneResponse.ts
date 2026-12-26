import type { EndpointDef, Scenario } from '../api/types';
import { same } from '../hooks/draftMerge';
import { NORMAL } from './choices';
import type { ResponsesKept } from './drafts';
import { BUILTIN_SCENARIOS, builtKey, draftOf, itemOf, mergeResponses, moveItem, renameItem, savedKey, withResponses, type ScenarioItem } from './responses';

/** A built-in response as an item to edit. The first save makes it the route's own. */
export const builtInItem = (name: string): ScenarioItem => itemOf(builtKey(name), name, BUILTIN_SCENARIOS[name] ?? {});

const originalName = (key: string): string | null => (key.startsWith('saved:') ? key.slice('saved:'.length) : null);
/** The new names of saved responses in these edits: the old one, then the new one. */
export const renamesOf = (kept: ResponsesKept): [from: string, to: string][] =>
  kept.edited.items.flatMap((item): [string, string][] => {
    const [from, to] = [originalName(item.key), item.name.trim()];
    return from === null || to === '' || from === to ? [] : [[from, to]];
  });

/** The edits without those of one response, over the route as it is saved now. Null when no edit is left. */
export function dropOne(endpoint: EndpointDef, kept: ResponsesKept | null, key: string, renamed?: readonly [string, string]): ResponsesKept | null {
  if (kept === null) return null;
  const rest = (draft: ResponsesKept['base']) => ({
    fixed: key === NORMAL ? null : draft.fixed,
    items: draft.items
      .filter((item) => item.key !== key)
      .map((item) => (renamed !== undefined && item.then?.scenario === renamed[0] ? { ...item, then: { ...item.then, scenario: renamed[1] } } : item)),
  });
  const base = draftOf(endpoint);
  const edited = mergeResponses(rest(kept.base), rest(kept.edited), base);
  return same(edited, base) ? null : { base, edited };
}

/**
 * The edits that are left after `sent` was saved under `name`. What was typed while the save ran stays, on top of what
 * is saved now.
 */
export function afterSave(route: EndpointDef, kept: ResponsesKept | null, sent: ScenarioItem | null, name: string): ResponsesKept | null {
  if (kept === null || sent === null) return dropOne(route, kept, NORMAL);
  const from = originalName(sent.key);
  const left = dropOne(route, kept, sent.key, from === null ? undefined : [from, name]);
  const typed = kept.edited.items.find((item) => item.key === sent.key);
  if (typed === undefined || same(typed, sent)) return left;
  return putBack(route, left, { ...typed, key: savedKey(name) });
}

/** The edits with this item in them again, over the route as it is saved now. */
export function putBack(route: EndpointDef, kept: ResponsesKept | null, draft: ScenarioItem): ResponsesKept {
  const { base, edited } = kept ?? { base: draftOf(route), edited: draftOf(route) };
  return { base, edited: { ...edited, items: edited.items.map((item) => (item.key === draft.key ? draft : item)) } };
}

/**
 * The route with the edits of one response, and the edits that are left (T17.W3c). The others stay a draft, so one that
 * is not finished never blocks this one. `endpoint` is the route as the file has it now.
 */
export function saveOne(endpoint: EndpointDef, kept: ResponsesKept, key: string): { route: EndpointDef; kept: ResponsesKept | null; name: string } {
  const now = draftOf(endpoint);
  const merged = mergeResponses(kept.base, kept.edited, now);
  if (key === NORMAL) {
    const route = withResponses(endpoint, { ...now, fixed: merged.fixed });
    return { route, kept: dropOne(route, kept, key), name: '' };
  }
  // A built-in response that somebody made the route's own in the meantime has the key of a saved one now.
  const item = merged.items.find((entry) => entry.key === key) ?? merged.items.find((entry) => key === builtKey(entry.name));
  if (item === undefined) throw new Error('This response is not in the route any more.');
  const name = item.name.trim();
  const before = now.items.find((entry) => entry.key === item.key);
  const items = before === undefined ? [...now.items, item] : renameItem(now.items.map((entry) => (entry.key === item.key ? { ...item, name: before.name } : entry)), item.key, name);
  const route = withResponses(endpoint, { ...now, items });
  return { route, kept: dropOne(route, kept, key, before === undefined ? undefined : [before.name, name]), name };
}

const withScenarios = (endpoint: EndpointDef, entries: readonly (readonly [string, Scenario])[]): EndpointDef =>
  entries.length > 0
    ? { ...endpoint, scenarios: Object.fromEntries(entries) }
    : (Object.fromEntries(Object.entries(endpoint).filter(([key]) => key !== 'scenarios')) as unknown as EndpointDef);

/** The route without a response. One that handed over to it goes to Normal next, or to the built-in one of that name. */
export function deleteOne(endpoint: EndpointDef, name: string): EndpointDef {
  const left = Object.entries(endpoint.scenarios ?? {}).filter(([key]) => key !== name);
  return withScenarios(
    endpoint,
    left.map(([key, scenario]) => {
      if (scenario.then?.scenario !== name || Object.hasOwn(BUILTIN_SCENARIOS, name)) return [key, scenario];
      return [key, { ...scenario, then: Object.fromEntries(Object.entries(scenario.then).filter(([part]) => part !== 'scenario')) }];
    }),
  );
}

/** The route with a response one place earlier or later. The first one whose conditions fit is sent. */
export function moveOne(endpoint: EndpointDef, name: string, by: number): EndpointDef {
  const entries = Object.entries(endpoint.scenarios ?? {});
  return withScenarios(endpoint, moveItem(entries, entries.findIndex(([key]) => key === name), by));
}

/**
 * Undo of a change of the responses: `now` with what `after` changed in `before` put back. What somebody else changed
 * since stays.
 */
export function takeBack(now: EndpointDef, before: EndpointDef, after: EndpointDef): EndpointDef {
  if (JSON.stringify(now) === JSON.stringify(after)) return before;
  const [was, made, current] = [before.scenarios ?? {}, after.scenarios ?? {}, now.scenarios ?? {}];
  const back = Object.entries(was).flatMap(([name, scenario]): [string, Scenario][] => {
    const found = Object.hasOwn(current, name) ? current[name] : undefined;
    if (found !== undefined) return [[name, same(found, made[name]) ? scenario : found]];
    return Object.hasOwn(made, name) ? [] : [[name, scenario]];
  });
  const added = Object.entries(current).filter(([name]) => !Object.hasOwn(was, name) && !Object.hasOwn(made, name));
  return withScenarios(now, [...back, ...added]);
}
