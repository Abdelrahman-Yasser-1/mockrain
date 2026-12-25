import { useCallback, useSyncExternalStore } from 'react';

/** Up to this width of the window the routes open over the page, not beside it (T17.W3a). `header.css` has it too. */
export const NARROW = '(max-width: 940px)';

/** Whether a media query holds now. False where the browser has no media queries. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      if (typeof window.matchMedia === 'undefined') return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener('change', listener);
      return () => {
        media.removeEventListener('change', listener);
      };
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => typeof window.matchMedia !== 'undefined' && window.matchMedia(query).matches);
}
