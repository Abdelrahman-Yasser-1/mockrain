import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';

/** The editors with unsaved work, and who wants to know when that changes. */
export type Editors = Readonly<{
  count: () => number;
  /** Marks one editor, until the returned function runs. */
  mark: () => () => void;
  subscribe: (listener: () => void) => () => void;
}>;

export function createEditors(): Editors {
  const open = new Set<object>();
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) listener();
  };
  return {
    count: () => open.size,
    mark: () => {
      const editor = {};
      open.add(editor);
      tell();
      return () => {
        open.delete(editor);
        tell();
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

export interface Leaving {
  /** The editors whose unsaved work closes with their screen. */
  editors: Editors;
  /** Runs a step that closes the current screen, asking first when an editor in it has unsaved work. */
  leave: (then: () => void) => void;
}

/** The window provides it (T17.S8). Alone, a screen just leaves. */
export const LeavingContext = createContext<Leaving>({
  editors: createEditors(),
  leave: (then) => {
    then();
  },
});

export const useLeave = (): Leaving['leave'] => useContext(LeavingContext).leave;

/** Marks unsaved work for as long as `dirty` holds. A draft that waits (`useKeptDraft`) does not need it. */
export function useUnsaved(dirty: boolean): void {
  const { editors } = useContext(LeavingContext);
  useEffect(() => (dirty ? editors.mark() : undefined), [dirty, editors]);
}

/** How many editors have unsaved work now. */
export function useOpenEditors(): number {
  const { editors } = useContext(LeavingContext);
  return useSyncExternalStore(editors.subscribe, editors.count);
}
