import { createContext, useContext, useEffect, useEffectEvent, useSyncExternalStore } from 'react';

import { matchesShortcut } from '../commands/useShortcuts';

/** The keys that send the request on the page: ⌘ Enter, or Ctrl+Enter on Windows and Linux. */
export const SEND_KEY = { key: 'Enter' } as const;
/** The same keys, as `aria-keyshortcuts` writes them. */
export const SEND_KEYS = 'Meta+Enter Control+Enter';

/** Whether the page that shows now has something to send, for the hint in the status bar (T17.W3b). */
export type SendCommand = Readonly<{ on: () => boolean; register: () => () => void; subscribe: (listener: () => void) => () => void }>;

export function createSendCommand(): SendCommand {
  let pages = 0;
  const listeners = new Set<() => void>();
  const add = (by: number) => {
    pages += by;
    for (const listener of listeners) listener();
  };
  return {
    on: () => pages > 0,
    register: () => {
      add(1);
      return () => { add(-1); };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

/** The window provides it. Alone, a page still sends, and no status bar says so. */
export const SendCommandContext = createContext<SendCommand>(createSendCommand());
export const useCanSend = (command: SendCommand): boolean => useSyncExternalStore(command.subscribe, command.on);

const underDialog = () => document.querySelector('[aria-modal="true"]') !== null;

/**
 * Sends with ⌘ Enter for as long as this page shows (AC-2). The window hears the keys before the field that has the
 * focus, so it works in every view, and an editor does not also add a line. Null while there is nothing to send.
 */
export function useSendCommand(send: (() => void) | null): void {
  const command = useContext(SendCommandContext);
  const on = send !== null;
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (!matchesShortcut(event, SEND_KEY) || underDialog()) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) send?.();
  });
  useEffect(() => {
    if (!on) return;
    const listen = (event: KeyboardEvent) => { press(event); };
    window.addEventListener('keydown', listen, { capture: true });
    const leave = command.register();
    return () => {
      window.removeEventListener('keydown', listen, { capture: true });
      leave();
    };
  }, [on, command]);
}
