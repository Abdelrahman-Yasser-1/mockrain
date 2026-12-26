import { useMemo } from 'react';

import type { EndpointDef } from '../api/types';
import { useKeptDraft } from '../hooks/useKeptDraft';
import { draftKeys, type ResponsesKept } from './drafts';
import { draftOf, mergeResponses, presetsFor, type ResponsesDraft } from './responses';

/** The responses of a route as they are edited here, and which of them the editor shows (T17.W3c). */
export function useResponses(backend: string, endpoint: EndpointDef) {
  const saved = useMemo(() => draftOf(endpoint), [endpoint]);
  /** `base` is what the edits started from, so a response added to the route elsewhere is not lost on Save (T17.S8). */
  const [kept, setKept] = useKeptDraft<ResponsesKept>(draftKeys(backend, endpoint.id).responses);
  const [shown, show] = useKeptDraft<string>(`shown:${backend}:${endpoint.id}`);
  const draft = useMemo(() => (kept === null ? saved : mergeResponses(kept.base, kept.edited, saved)), [kept, saved]);
  const update = (change: (draft: ResponsesDraft) => ResponsesDraft) => {
    setKept((existing) => ({ base: saved, edited: change(existing === null ? saved : mergeResponses(existing.base, existing.edited, saved)) }));
  };
  return {
    draft,
    /** The name or the key of the response in the editor. Null until one was chosen here. */
    shown,
    show,
    update,
    /** Starts a new response, not saved yet, and shows it. */
    add: (preset: string) => {
      const item = presetsFor(endpoint).find(({ id }) => id === preset)?.make(draft.items.map(({ name }) => name));
      if (item === undefined) return;
      update((value) => ({ ...value, items: [...value.items, item] }));
      show(item.key);
    },
  };
}
export type Responses = ReturnType<typeof useResponses>;
