import { useMemo } from 'react';

import type { EndpointDef } from '../api/types';
import { same } from '../hooks/draftMerge';
import { useKeptDraft } from '../hooks/useKeptDraft';
import { NORMAL } from './choices';
import { draftKeys, type ResponsesKept } from './drafts';
import { builtInItem, dropOne } from './oneResponse';
import { BUILTIN_SCENARIOS, builtKey, draftOf, mergeResponses, presetsFor, savedKey, type FixedResponse, type ResponsesDraft, type ScenarioItem } from './responses';

/** The responses of a route as they are edited here, and which of them the editor shows (T17.W3c). */
/** A response without the file it does not send, so looking at Image and going back is no edit. */
const sent = (value: ScenarioItem | FixedResponse | null | undefined): unknown => (value === null || value === undefined ? value : ('body' in value ? value.body : value.sends) === 'file' ? value : { ...value, file: null });

export function useResponses(backend: string, endpoint: EndpointDef) {
  const saved = useMemo(() => draftOf(endpoint), [endpoint]);
  /** `base` is what the edits started from, so a response added to the route elsewhere is not lost on Save (T17.S8). */
  const [kept, setKept] = useKeptDraft<ResponsesKept>(draftKeys(backend, endpoint.id).responses);
  const [shown, show] = useKeptDraft<string>(`shown:${backend}:${endpoint.id}`);
  const draft = useMemo(() => (kept === null ? saved : mergeResponses(kept.base, kept.edited, saved)), [kept, saved]);

  const update = (change: (draft: ResponsesDraft) => ResponsesDraft) => {
    setKept((existing) => {
      const edited = change(existing === null ? saved : mergeResponses(existing.base, existing.edited, saved));
      // An edit that a person took back by hand is no edit.
      return same(edited, saved) ? null : { base: saved, edited };
    });
  };
  /** The item with this key or name: one of the route, one that is not saved yet, or a built-in one. Null for Normal. */
  const find = (which: string): ScenarioItem | null => {
    const name = which.replace(/^built:/, '');
    return draft.items.find(({ key }) => key === which || key === savedKey(name) || key === builtKey(name)) ?? (Object.hasOwn(BUILTIN_SCENARIOS, name) ? builtInItem(name) : null);
  };
  const savedItem = (key: string) => saved.items.find((item) => item.key === key);
  const add = (item: ScenarioItem) => {
    update((value) => ({ ...value, items: [...value.items, item] }));
    show(item.key);
  };
  return {
    draft,
    saved,
    kept,
    setKept,
    /** The name or the key of the response in the editor. Null until one was chosen here. */
    shown,
    show,
    find,
    savedItem,
    add,
    /** Starts a new response from a preset, not saved yet, and shows it. */
    addPreset: (preset: string) => {
      const item = presetsFor(endpoint).find(({ id }) => id === preset)?.make(draft.items.map(({ name }) => name));
      if (item !== undefined) add(item);
    },
    /** Puts an edit of one response into the draft. */
    edit: (item: ScenarioItem) => {
      const pristine = item.key.startsWith('built:') && same(item, builtInItem(item.key.slice('built:'.length)));
      update(({ items, ...rest }) => ({
        ...rest,
        items: pristine
          ? items.filter(({ key }) => key !== item.key)
          : items.some(({ key }) => key === item.key)
            ? items.map((entry) => (entry.key === item.key ? item : entry))
            : [...items, item],
      }));
    },
    editNormal: (fixed: FixedResponse) => { update((value) => ({ ...value, fixed })); },
    /** Whether a response has edits that are not saved. */
    changed: (key: string): boolean => (key === NORMAL ? !same(sent(draft.fixed), sent(saved.fixed)) : !same(sent(draft.items.find((item) => item.key === key)), sent(savedItem(key)))),
    /** Drops the edits of one response. */
    reset: (key: string) => { setKept((existing) => dropOne(endpoint, existing, key)); },
  };
}
export type Responses = ReturnType<typeof useResponses>;
