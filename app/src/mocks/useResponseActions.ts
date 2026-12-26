import { useMutation } from '@tanstack/react-query';

import { adminGet, adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { EndpointDef, Scenarios } from '../api/types';
import { useToast } from '../components/Toast';
import { errorMessage } from '../lib/errors';
import { labelOf, NORMAL } from './choices';
import { afterSave, deleteOne, dropOne, moveOne, putBack, saveOne, takeBack } from './oneResponse';
import { BUILTIN_SCENARIOS, type ScenarioItem } from './responses';
import type { Responses } from './useResponses';
import { useSaveRoute } from './useSaveRoute';

/**
 * What changes the responses of a route in the file, one at a time (T17.W3c). Save writes one response and leaves the
 * drafts of the others. Delete and Move are saved at once, with Undo.
 */
export function useResponseActions(backend: string, endpoint: EndpointDef, responses: Responses, onSaved: () => Promise<void>) {
  const api = useApi();
  const { addToast } = useToast();
  const saveRoute = useSaveRoute(backend, endpoint.id);
  const route = `${endpoint.method} ${endpoint.path}`;
  const at = `/scenarios/${encodeURIComponent(endpoint.id)}`;
  const chosen = async () => (await adminGet<Scenarios>(api, backend, '/scenarios')).active[endpoint.id];
  const choose = (name: string | null) => (name === null ? adminSend(api, backend, 'DELETE', at) : adminSend(api, backend, 'PUT', at, { name }));
  const failed = (error: Error) => { addToast({ message: errorMessage(error), tone: 'error' }); };
  const undo = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onError: failed, onSettled: onSaved });
  const say = (message: string, back: () => Promise<unknown>) => {
    addToast({ message, duration: 8000, undo: { label: 'Undo', onClick: () => { undo.mutate(back); } } });
  };

  const save = useMutation({
    mutationFn: async ({ item, use }: { item: ScenarioItem | null; use: boolean }) => {
      const { kept } = responses;
      if (kept === null) return;
      let name = '';
      const { after } = await saveRoute((current) => {
        const saved = saveOne(current, kept, item?.key ?? NORMAL);
        name = saved.name;
        return saved.route;
      });
      // The chosen response is chosen by its name, so a new name is chosen again.
      const old = item?.key.startsWith('saved:') === true ? item.key.slice('saved:'.length) : null;
      if (use || (old !== null && old !== name && (await chosen()) === old)) await choose(name);
      // The screen reads the saved route first, so the text before the save never shows again.
      await onSaved();
      responses.setKept((now) => afterSave(after, now, item, name));
      if (item !== null) responses.show(name);
      addToast({ message: use ? `Saved. ${route}: your app gets ${labelOf(name)}.` : `Saved ${item === null ? 'Normal' : labelOf(name)} of ${route}.` });
    },
    onSettled: onSaved,
  });

  const remove = useMutation({
    mutationFn: async (item: ScenarioItem) => {
      const name = item.key.slice('saved:'.length);
      const { before, after } = await saveRoute((current) => deleteOne(current, name));
      // The built-in response of the same name takes its place, when there is one.
      const wasChosen = (await chosen()) === name && !Object.hasOwn(BUILTIN_SCENARIOS, name);
      if (wasChosen) await choose(null);
      const draft = responses.changed(item.key) ? item : null;
      await onSaved();
      responses.setKept((now) => dropOne(after, now, item.key));
      responses.show(NORMAL);
      say(`Deleted ${labelOf(name)}.${wasChosen ? ' Your app gets Normal.' : ''}`, async () => {
        const back = await saveRoute((current) => takeBack(current, before, after));
        if (wasChosen && (await chosen()) === undefined) await choose(name);
        await onSaved();
        if (draft !== null) responses.setKept((now) => putBack(back.after, now, draft));
        responses.show(name);
      });
    },
    onError: failed,
    onSettled: onSaved,
  });

  const move = useMutation({
    mutationFn: async ({ item, by }: { item: ScenarioItem; by: number }) => {
      const name = item.key.slice('saved:'.length);
      const { before, after } = await saveRoute((current) => moveOne(current, name, by));
      const names = Object.keys(after.scenarios ?? {});
      say(`${labelOf(name)} is number ${String(names.indexOf(name) + 1)} of ${String(names.length)}.`, () => saveRoute((current) => takeBack(current, before, after)));
    },
    onError: failed,
    onSettled: onSaved,
  });

  /** Drops the edits of a response, or a new response that was never saved. */
  const reset = (item: ScenarioItem | null) => {
    const key = item?.key ?? NORMAL;
    const { fixed } = responses.draft;
    const unsaved = item !== null && responses.savedItem(key) === undefined && !key.startsWith('built:');
    responses.reset(key);
    if (unsaved) responses.show(NORMAL);
    addToast({
      message: unsaved ? `Dropped the new response ${labelOf(item.name)}.` : `${item === null ? 'Normal' : labelOf(item.name)} is as it was saved.`,
      duration: 8000,
      undo: {
        label: 'Undo',
        onClick: () => {
          if (item !== null) responses.edit(item);
          else if (fixed !== null) responses.editNormal(fixed);
          responses.show(key);
        },
      },
    });
  };
  return { save, remove, move, reset, busy: save.isPending || remove.isPending || move.isPending || undo.isPending };
}
