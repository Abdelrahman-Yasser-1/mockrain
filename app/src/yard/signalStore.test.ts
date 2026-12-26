import { describe, expect, it } from 'vitest';
import { AREAS, initialSignalState, loadSignalState, PLACES, saveSignalState, SIGNAL_STORAGE_KEY, signalReducer, SPLIT, type RoutesView } from './signalStore';

function memory(saved: Readonly<Record<string, unknown>> = {}) {
  const data = new Map(Object.entries(saved).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}
const V2_KEY = 'mockrain.signal.v2';
/** What version 2 kept for a person who used three backends. */
const v2 = (route: unknown, more: object = {}) => ({ version: 2, route, sidebarVisible: false, expanded: ['shop'], recentBackends: ['shop', 'blog', 'docs'], lastPlace: { shop: 'content', blog: 'runner' }, ...more });

describe('Signal navigation', () => {
  it('AC-1 remembers places and caps recents at eight', () => {
    let state = initialSignalState();
    for (let i = 0; i < 10; i++) state = signalReducer(state, { type: 'open', backend: String(i) });
    state = signalReducer(state, { type: 'place', place: 'traffic' });
    state = signalReducer(state, { type: 'home' });
    state = signalReducer(state, { type: 'open', backend: '9' });
    expect(state.route).toEqual({ kind: 'place', backend: '9', place: 'traffic' });
    expect(state.recentBackends).toEqual(['9', '8', '7', '6', '5', '4', '3', '2']);
  });
  it('AC-2 forgets everything about a backend', () => {
    let state = signalReducer(initialSignalState(), { type: 'open', backend: 'shop' });
    state = signalReducer(state, { type: 'forget', backend: 'shop' });
    expect(state).toEqual(initialSignalState());
  });
  it('AC-3 comes back to every place and page it saved', () => {
    const storage = memory();
    for (const place of PLACES) {
      const state = signalReducer(initialSignalState(), { type: 'open', backend: 'home', place });
      saveSignalState(state, storage);
      expect(loadSignalState(storage), place).toEqual(state);
    }
    for (const area of AREAS) {
      const state = signalReducer(initialSignalState(), { type: 'area', area });
      saveSignalState(state, storage);
      expect(loadSignalState(storage), area).toEqual(state);
    }
  });
  it('AC-3 opens the Workspace when what it saved is not valid', () => {
    const state = signalReducer(initialSignalState(), { type: 'open', backend: 'home', place: 'content' });
    for (const invalid of [
      { ...state, version: 6 },
      { ...state, route: { kind: 'place', backend: 'x', place: 'bad' } },
      { ...state, route: { kind: 'area', area: 'bad' } },
      { ...state, recentBackends: Array(9).fill('x') },
      { ...state, lastPlace: { x: 'bad' } },
    ])
      expect(loadSignalState(memory({ [SIGNAL_STORAGE_KEY]: invalid }))).toEqual(initialSignalState());
  });
  it('AC-4 migrates Studio once, distinguishing Home from a backend named home', () => {
    const storage = memory({ 'studio.ui.v1': { version: 1, activeProject: 'home', recentProjects: ['home', 'shop'] } });
    const state = loadSignalState(storage);
    expect(state.route).toEqual({ kind: 'place', backend: 'home', place: 'mocks' });
    expect(state.recentBackends).toEqual(['home', 'shop']);
    storage.setItem('studio.ui.v1', JSON.stringify({ version: 1, activeProject: 'other', recentProjects: [] }));
    expect(loadSignalState(storage)).toEqual(state);
    expect(loadSignalState(memory({ 'studio.ui.v1': { version: 1, activeProject: 'studio://home', recentProjects: [] } })).route).toEqual({ kind: 'home' });
  });
  it.each([
    ['mocks', 'mocks'],
    // Data and content was one place, which opened on the tables. They are in Data now.
    ['content', 'data'],
    ['runner', 'runner'],
    ['traffic', 'traffic'],
    ['settings', 'settings'],
    // Names from before the Night Yard shell, which version 2 renamed when it read them.
    ['endpoints', 'mocks'],
    ['data', 'data'],
    ['requests', 'mocks'],
  ])('W2-AC-2: a window that version 2 saved on %s opens %s of the same backend', (before, after) => {
    const storage = memory({ [V2_KEY]: v2({ kind: 'place', backend: 'shop', place: before }) });
    const state = loadSignalState(storage);
    expect(state).toEqual({ version: 5, route: { kind: 'place', backend: 'shop', place: after }, recentBackends: ['shop', 'blog', 'docs'], lastPlace: { shop: 'data', blog: 'runner' }, routes: {} });
    expect(loadSignalState(storage)).toEqual(state);
  });
  it.each([
    [{ kind: 'home' }, { kind: 'home' }],
    [{ kind: 'area', area: 'agents' }, { kind: 'area', area: 'agents' }],
    // Requests was a page of its own until it got its screen. It belongs to a backend now.
    [{ kind: 'area', area: 'requests' }, { kind: 'home' }],
  ])('W2-AC-2: a window that version 2 saved at %j opens %j', (before, after) => {
    expect(loadSignalState(memory({ [V2_KEY]: v2(before) })).route).toEqual(after);
  });
  it('W2-AC-2: version 2 is read once, and the width of the old sidebar is forgotten', () => {
    const storage = memory({ [V2_KEY]: v2({ kind: 'place', backend: 'shop', place: 'content' }), 'mockrain.rail': { compact: true, width: 300 } });
    saveSignalState(signalReducer(loadSignalState(storage), { type: 'place', place: 'content' }), storage);
    expect(loadSignalState(storage).route).toEqual({ kind: 'place', backend: 'shop', place: 'content' });
    expect(storage.getItem('mockrain.rail')).toBeNull();
  });
  it('W2-AC-2: a broken version 2 opens the Workspace', () => {
    for (const broken of ['{', v2({ kind: 'place', backend: '', place: 'mocks' }), v2({ kind: 'home' }, { recentBackends: [1] }), v2({ kind: 'home' }, { lastPlace: { shop: 'bad' } })])
      expect(loadSignalState(memory({ [V2_KEY]: broken }))).toEqual(initialSignalState());
  });
  it('AC-7 opens a page of its own, keeps it across a reload and leaves place changes to backends', () => {
    const storage = memory();
    let state = signalReducer(initialSignalState(), { type: 'area', area: 'agents' });
    expect(state.route).toEqual({ kind: 'area', area: 'agents' });
    expect(signalReducer(state, { type: 'place', place: 'content' })).toBe(state);
    saveSignalState(state, storage);
    expect(loadSignalState(storage)).toEqual(state);
    state = signalReducer(state, { type: 'open', backend: 'shop' });
    expect(state.route).toEqual({ kind: 'place', backend: 'shop', place: 'mocks' });
  });
  it('AC-5 tolerates malformed JSON and unavailable storage', () => {
    expect(loadSignalState(memory({ [SIGNAL_STORAGE_KEY]: '{' }))).toEqual(initialSignalState());
    const blocked = () => {
      throw Error('blocked');
    };
    const broken = { getItem: blocked, setItem: blocked, removeItem: blocked };
    expect(loadSignalState(broken)).toEqual(initialSignalState());
    expect(() => {
      saveSignalState(initialSignalState(), broken);
    }).not.toThrow();
  });

  describe('W3a-AC-2: the open routes of each backend', () => {
    const shop = { tabs: ['a', 'b'], active: 'b', folded: ['orders'], width: 300, split: 62 };
    const set = (state: ReturnType<typeof initialSignalState>, backend: string, update: (view: RoutesView | undefined) => RoutesView) => signalReducer(state, { type: 'routes', backend, update });

    it('come back after a restart, for each backend apart', () => {
      const storage = memory();
      let state = signalReducer(initialSignalState(), { type: 'open', backend: 'shop' });
      state = set(state, 'shop', () => shop);
      state = set(state, 'blog', (view) => ({ ...shop, tabs: view?.tabs ?? ['x'], active: 'x' }));
      saveSignalState(state, storage);
      expect(loadSignalState(storage)).toEqual(state);
      expect(loadSignalState(storage).routes).toEqual({ shop, blog: { ...shop, tabs: ['x'], active: 'x' } });
    });
    it('are empty for a window that version 3 saved, which opens where it was', () => {
      const v3 = { version: 3, route: { kind: 'place', backend: 'shop', place: 'traffic' }, recentBackends: ['shop'], lastPlace: { shop: 'traffic' } };
      const storage = memory({ 'mockrain.signal.v3': v3 });
      expect(loadSignalState(storage)).toEqual({ ...v3, version: 5, routes: {} });
      // Version 3 is read once: what this version saved wins from then on.
      saveSignalState(set(loadSignalState(storage), 'shop', () => shop), storage);
      expect(loadSignalState(storage).routes).toEqual({ shop });
    });
    it('W3b: keep their tabs from version 4, with the line above the response in the middle', () => {
      const old = { tabs: ['a', 'b'], active: 'b', folded: ['orders'], width: 300 };
      const v4 = { version: 4, route: { kind: 'place', backend: 'shop', place: 'mocks' }, recentBackends: ['shop'], lastPlace: { shop: 'mocks' }, routes: { shop: old, blog: null } };
      const storage = memory({ 'mockrain.signal.v4': v4 });
      expect(loadSignalState(storage)).toEqual({ ...v4, version: 5, routes: { shop: { ...old, split: SPLIT.usual } } });
      saveSignalState(set(loadSignalState(storage), 'shop', () => shop), storage);
      expect(loadSignalState(storage).routes).toEqual({ shop });
    });
    it('lose only the entry that is damaged', () => {
      const state = set(signalReducer(initialSignalState(), { type: 'open', backend: 'shop' }), 'shop', () => shop);
      for (const damaged of [{ ...shop, tabs: 'a' }, { ...shop, active: 3 }, { ...shop, folded: [1] }, { ...shop, width: null }, { ...shop, split: '50' }, null])
        expect(loadSignalState(memory({ [SIGNAL_STORAGE_KEY]: { ...state, routes: { ...state.routes, blog: damaged } } }))).toEqual(state);
      expect(loadSignalState(memory({ [SIGNAL_STORAGE_KEY]: { ...state, routes: [] } }))).toEqual({ ...state, routes: {} });
    });
    it('of a backend go when the backend is forgotten', () => {
      const storage = memory();
      const state = set(set(initialSignalState(), 'shop', () => shop), 'blog', () => shop);
      saveSignalState(state, storage);
      const less = signalReducer(state, { type: 'forget', backend: 'shop' });
      saveSignalState(less, storage, state);
      expect(loadSignalState(storage).routes).toEqual({ blog: shop });
    });
    it('of one window do not go when another window saves', () => {
      const storage = memory();
      const start = set(initialSignalState(), 'blog', () => shop);
      saveSignalState(start, storage);
      // The first window opens a tab in shop. The second one, which started before that, folds a folder in blog.
      saveSignalState(set(start, 'shop', () => shop), storage, start);
      saveSignalState(set(start, 'blog', () => ({ ...shop, folded: [] })), storage, start);
      expect(loadSignalState(storage).routes).toEqual({ shop, blog: { ...shop, folded: [] } });
    });
  });
});
