import { createContext, useContext, useEffect } from 'react';

export interface Leaving {
  /** The editors whose unsaved work closes with their screen. */
  editors: Set<object>;
  /** Runs a step that closes the current screen, asking first when an editor in it has unsaved work. */
  leave: (then: () => void) => void;
}

/** The window provides it (T17.S8). Alone, a screen just leaves. */
export const LeavingContext = createContext<Leaving>({
  editors: new Set(),
  leave: (then) => {
    then();
  },
});

export const useLeave = (): Leaving['leave'] => useContext(LeavingContext).leave;

/** Marks unsaved work for as long as `dirty` holds. A draft that waits (`useKeptDraft`) does not need it. */
export function useUnsaved(dirty: boolean): void {
  const { editors } = useContext(LeavingContext);
  useEffect(() => {
    if (!dirty) return;
    const editor = {};
    editors.add(editor);
    return () => {
      editors.delete(editor);
    };
  }, [dirty, editors]);
}
