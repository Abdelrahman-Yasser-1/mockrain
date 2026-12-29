import { useMutation } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useId, useRef } from 'react';

import { ContextMenu, menuPosition } from '../components/ContextMenu';
import { adminGet, adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { EndpointDef, Rotation, Scenarios } from '../api/types';
import { useToast } from '../components/Toast';
import { errorMessage } from '../lib/errors';
import { MenuButton, RadioGroup } from '../ui/controls';
import { activeChanges } from './activeChange';
import { CHOICES, choicesOf, labelOf, NORMAL, ROTATING, sentenceOf, withFailOnce, withoutFailOnce } from './choices';
import { presetsFor } from './responses';
import { statusTone } from './routes';
import type { Now } from './useNow';
import type { RouteLog } from './useRouteLog';
import { useSaveRoute } from './useSaveRoute';

/** How a route chooses what it sends: the chosen response, and what happens without one. */
type State = Readonly<{ picked: string | null; rotation: Rotation }>;
const rotationOf = (endpoint: EndpointDef): Rotation => endpoint.rotation ?? 'matching';
const withRotation = (endpoint: EndpointDef, rotation: Rotation): EndpointDef => {
  if (rotationOf(endpoint) === rotation) return endpoint;
  if (rotation !== 'matching') return { ...endpoint, rotation };
  return Object.fromEntries(Object.entries(endpoint).filter(([key]) => key !== 'rotation')) as unknown as EndpointDef;
};

/**
 * What the app gets from a route (T17.W3c): one button per response, New response, and what happens while Normal is
 * active. Choosing changes it at once through `/scenarios/:id`, with Undo. Normal lets the route decide again.
 */
export function ActiveResponse({ backend, endpoint, active: { picked, now, pick, setPick }, log, canWrite, onSaved, onShow, onNew, menu }: Readonly<{
  backend: string;
  endpoint: EndpointDef;
  /** What the app gets now, and what was chosen here. */
  active: Now;
  menu?: { anchor: HTMLElement | null; close: () => void };
  /** The requests to this route, because a response can hand over to the next one. */
  log: RouteLog;
  canWrite: boolean;
  onSaved: () => Promise<void>;
  /** A response was chosen here, so its editor can show it. */
  onShow: (name: string) => void;
  /** Starts a new response from a preset, by its id. */
  onNew: (preset: string) => void;
}>) {
  const api = useApi();
  const { addToast, dismissToast } = useToast();
  /** The message about the last choice. The next choice takes its place, because its Undo would put back an older one. */
  const said = useRef<number | null>(null);
  const name = useId();
  const saveRoute = useSaveRoute(backend, endpoint.id);
  const id = encodeURIComponent(endpoint.id);
  const route = `${endpoint.method} ${endpoint.path}`;
  const choices = choicesOf(endpoint, picked);
  const own = Object.keys(endpoint.scenarios ?? {});

  /** Puts the choice in place; without a `rotation` that one stays. What did not change is not written, so nothing starts again by accident. */
  const put = async (next: Pick<State, 'picked'> & Partial<State>, once = false): Promise<State> => {
    const { before } = await saveRoute((current) => withRotation(current, next.rotation ?? rotationOf(current)));
    const { active } = await adminGet<Scenarios>(api, backend, '/scenarios');
    if (next.picked !== null) {
      const after = await log.mark();
      await adminSend(api, backend, 'PUT', `/scenarios/${id}`, { name: next.picked });
      setPick({ name: next.picked, after, once });
    } else if (active[endpoint.id] !== undefined) {
      await adminSend(api, backend, 'DELETE', `/scenarios/${id}`);
      setPick(null);
    }
    return { picked: active[endpoint.id] ?? null, rotation: rotationOf(before) };
  };
  const failed = (error: Error) => { addToast({ message: errorMessage(error), tone: 'error' }); };
  // One after the other, in the order of the clicks. Nothing is disabled meanwhile: that would take the keyboard away.
  const scope = { id: activeChanges(backend, endpoint.id) };
  const undo = useMutation({ scope, mutationFn: (work: () => Promise<unknown>) => work(), onError: failed, onSettled: onSaved });
  const say = (words: string, back: () => Promise<unknown>) => {
    if (said.current !== null) dismissToast(said.current);
    said.current = addToast({ message: `${route}: ${words}`, duration: 8000, undo: { label: 'Undo', onClick: () => { undo.mutate(back); } } });
  };
  const change = useMutation({
    scope,
    mutationFn: (next: State) => put(next),
    onSuccess: (before, next) => {
      const words = next.picked !== null ? `your app gets ${labelOf(next.picked)}.` : next.rotation === 'matching' ? 'your app gets Normal.' : next.rotation === 'random' ? 'your app gets its responses at random.' : 'your app gets its responses in turn.';
      say(words, () => put(before));
    },
    onError: failed,
    onSettled: onSaved,
  });
  const failOnce = useMutation({
    scope,
    mutationFn: async () => {
      let made = withFailOnce(endpoint);
      await saveRoute((current) => {
        made = withFailOnce(current);
        return made.endpoint;
      });
      return { ...made, before: await put({ picked: made.name }, true) };
    },
    onSuccess: ({ before, name: made, added }) => {
      onShow(made);
      say('the next request fails with 500.', async () => {
        await put(before);
        if (added) await saveRoute((current) => withoutFailOnce(current, made));
      });
    },
    onError: failed,
    onSettled: onSaved,
  });
  const restart = useMutation({
    mutationFn: () => adminSend(api, backend, 'POST', `/endpoints/${id}/rotation/reset`),
    onSuccess: () => { addToast({ message: `${route} starts again with its first response.` }); },
    onError: failed,
  });

  /** Fail once was sent. The engine would fail again after the next change of the file, so the choice is taken back. */
  const letGo = useMutation({
    scope,
    mutationFn: async (spent: string) => {
      const { active } = await adminGet<Scenarios>(api, backend, '/scenarios');
      if (active[endpoint.id] !== spent) return false;
      await adminSend(api, backend, 'DELETE', `/scenarios/${id}`);
      // A route that goes through its responses would send this one again and again.
      if (rotationOf(endpoint) !== 'matching') await saveRoute((current) => withoutFailOnce(current, spent));
      return true;
    },
    onSuccess: (done, spent) => {
      if (done) addToast({ message: `${labelOf(spent)} was sent. ${route}: your app gets Normal again.` });
    },
    onError: failed,
    onSettled: onSaved,
  });
  const over = !menu && canWrite && pick?.once === true && now.spent === pick.name ? now.spent : null;
  const release = useEffectEvent((spent: string) => {
    setPick(null);
    letGo.mutate(spent);
  });
  useEffect(() => {
    if (over !== null) release(over);
  }, [over]);

  /** What was asked for last, while it is saved: it shows at once, and the next arrow key goes on from it. */
  const asked = change.isPending ? change.variables : null;
  const rotation = asked?.rotation ?? rotationOf(endpoint);
  const shown = asked === null ? now.key : (asked.picked ?? (rotation === 'matching' || own.length === 0 ? NORMAL : ROTATING));
  const choose = (key: string) => {
    if (key === shown) return;
    onShow(key);
    change.mutate({ picked: key === NORMAL || key === ROTATING ? null : key, rotation: key === NORMAL ? 'matching' : rotation });
  };
  /** The marked button is a promise until the backend has it, and these words say so. */
  const sentence = asked === null ? sentenceOf(endpoint, now) : `Saving ${choices.find(({ key }) => key === shown)?.label ?? labelOf(shown)}…`;
  const byNumber = useEffectEvent((event: KeyboardEvent) => {
    if (!canWrite || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !/^[1-9]$/.test(event.key)) return;
    if (event.target instanceof Element && event.target.closest('input:not([type=radio]), textarea, select, [contenteditable=true], [role=dialog], [role=combobox]')) return;
    if (menu || document.querySelector('[role=menu], dialog[open], [aria-modal=true]')) return;
    const choice = choices[Number(event.key)-1];
    if (choice) {
      event.preventDefault();
      choose(choice.key);
    }
  });
  useEffect(() => {
    if (menu) return;
    const key = (event: KeyboardEvent) => { byNumber(event); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); };
  }, [menu]);
  if (menu) return <ContextMenu label={`Change ${route} answer`} anchor={menu.anchor}
    position={menu.anchor ? menuPosition(menu.anchor) : null} onClose={menu.close}
    items={choices.map(({key,label,status},index)=>({
      id:String(index), label:status===null?label:`${String(status)} ${label}`,current:key===shown,
      ...(index<9?{shortcut:String(index+1)}:{}),onSelect:()=>{choose(key);}
    }))}/>;
  const presets = presetsFor(endpoint);
  return (
    <div className="mocks-active" data-saving={asked !== null}>
      <div className="mocks-active-line">
        <span className="mocks-active-label" aria-hidden="true">Active response</span>
        <RadioGroup
          name={name}
          variant="segmented"
          className="mocks-active-set"
          label="Active response"
          value={shown}
          disabled={!canWrite}
          onChange={choose}
          options={choices.map(({ key, label, status }, index) => ({
            value: key,
            label: (
              <>
                {index < 9 && canWrite && <kbd aria-hidden="true" data-number={index+1} />}
                {status === null ? null : <><span className={`mocks-active-status ${statusTone(status)}`}>{status}</span>{' '}</>}
                {label}
              </>
            ),
          }))}
        />
        {canWrite ? (
          <MenuButton
            label="New response"
            className="ghost"
            items={[{ id: 'once', label: 'Fail once · 500, then Normal' }, ...presets.map(({ id: preset, label }) => ({ id: preset, label }))]}
            onSelect={(preset) => {
              if (preset === 'once') { if (!failOnce.isPending) failOnce.mutate(); }
              else onNew(preset);
            }}
          >
            New response
          </MenuButton>
        ) : null}
      </div>
      {own.length === 0 && sentence === null ? null : (
        <div className="mocks-active-line">
          <p className="mocks-active-now" role="status">{sentence}</p>
          {now.key === ROTATING && canWrite && endpoint.rotation === 'sequential' ? (
            <button type="button" className="ghost" disabled={restart.isPending} onClick={() => { restart.mutate(); }}>Start again</button>
          ) : null}
          {own.length === 0 ? null : (
            <label className="mocks-active-choice">
              When Normal is active
              <select value={rotation} disabled={!canWrite} onChange={(event) => { change.mutate({ picked: null, rotation: event.target.value as Rotation }); }}>
                {CHOICES.map((choice) => <option key={choice.id} value={choice.id}>{choice.about}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
