import { createContext, useContext, useEffect, useEffectEvent, useSyncExternalStore } from 'react';

type TabActions = Readonly<{
  /** Closes the active tab, asking first when it has unsaved edits. */
  close: () => void;
  /** Opens the next tab, or the one before, and starts again at the other end. */
  step: (by: 1 | -1) => void;
}>;
/** The tabs of the page that shows now, for the window's commands: Close tab, Next tab and Previous tab (T17.W3a). */
export type OpenTabs = Readonly<{
  /** How many tabs the commands can act on. None while a question about them is open. */
  count: () => number;
  run: TabActions;
  register: (count: number, actions: TabActions) => () => void;
  subscribe: (listener: () => void) => () => void;
}>;

export function createOpenTabs(): OpenTabs {
  let now: Readonly<{ count: number; actions: TabActions }> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: typeof now) => {
    now = next;
    for (const listener of listeners) listener();
  };
  return {
    count: () => now?.count ?? 0,
    run: { close: () => now?.actions.close(), step: (by) => now?.actions.step(by) },
    register: (count, actions) => {
      const mine = { count, actions };
      set(mine);
      return () => {
        if (now === mine) set(null);
      };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The window provides it. Alone, a page just has no commands for its tabs. */
export const OpenTabsContext = createContext<OpenTabs>(createOpenTabs());

export const useOpenTabCount = (tabs: OpenTabs): number => useSyncExternalStore(tabs.subscribe, tabs.count);

/** Lets the window's commands act on the tabs of this page for as long as it shows. */
export function useTabCommands(count: number, actions: TabActions): void {
  const tabs = useContext(OpenTabsContext);
  const close = useEffectEvent(actions.close);
  const step = useEffectEvent(actions.step);
  useEffect(() => tabs.register(count, { close: () => { close(); }, step: (by) => { step(by); } }), [tabs, count]);
}

/** The tab a step away from the active one, or null when there is no other. */
export function tabBeside(ids: readonly string[], active: string | null, by: 1 | -1): string | null {
  const at = active === null ? -1 : ids.indexOf(active);
  const next = at < 0 ? ids.at(by === 1 ? 0 : -1) : ids[(at + by + ids.length) % ids.length];
  return next === undefined || next === active ? null : next;
}
