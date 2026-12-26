import { describe, expect, it } from 'vitest';

import type { EndpointDef } from '../api/types';
import type { RoutesView } from '../yard/signalStore';
import { closeTabs, openTab, orderTabs, putTab, shownTabs } from './routeTabs';

const routes = (...ids: string[]) => ids.map((id): EndpointDef => ({ id, type: 'static', method: 'GET', path: `/${id}` }));
const view = (tabs: string[], active: string | null): RoutesView => ({ tabs, active, folded: ['orders'], width: 300, split: 50 });
const all = routes('a', 'b', 'c', 'd');
const seen = (next: RoutesView | undefined, endpoints = all) => {
  const { tabs, active } = shownTabs(next, endpoints);
  return [tabs.map((tab) => tab.id).join(''), active?.id ?? null];
};

describe('W3a: the open routes', () => {
  it('starts with the first route, once', () => {
    expect(seen(undefined)).toEqual(['a', 'a']);
    expect(seen(undefined, [])).toEqual(['', null]);
    expect(seen(view([], null))).toEqual(['', null]);
  });

  it('W3a-AC-2: leaves out a route that is gone, and shows its neighbour when it was the active one', () => {
    expect(seen(view(['a', 'x', 'c'], 'c'))).toEqual(['ac', 'c']);
    expect(seen(view(['a', 'x', 'c'], 'x'))).toEqual(['ac', 'c']);
    expect(seen(view(['a', 'x'], 'x'))).toEqual(['a', 'a']);
    expect(seen(view(['x'], 'x'))).toEqual(['', null]);
  });

  it('opens a route once, at the end, and keeps the folders and the width', () => {
    expect(openTab(view(['a'], 'a'), all, 'c')).toEqual({ tabs: ['a', 'c'], active: 'c', folded: ['orders'], width: 300, split: 50 });
    expect(seen(openTab(view(['a', 'c'], 'c'), all, 'a'))).toEqual(['ac', 'a']);
    expect(seen(openTab(undefined, all, 'b'))).toEqual(['ab', 'b']);
  });

  it.each([
    ['the active one: its right neighbour', ['b'], 'b', ['acd', 'c']],
    ['the last one: its left neighbour', ['d'], 'd', ['abc', 'c']],
    ['another one', ['a'], 'c', ['bcd', 'c']],
    ['all the others', ['a', 'c', 'd'], 'c', ['b', 'b']],
    ['every one', ['a', 'b', 'c', 'd'], 'b', ['', null]],
  ])('closes %s', (_name, ids, active, expected) => {
    expect(seen(closeTabs(view(['a', 'b', 'c', 'd'], active), all, ids))).toEqual(expected);
  });

  it('forgets a route that is gone when the tabs change next', () => {
    expect(closeTabs(view(['a', 'x', 'b'], 'a'), all, ['b']).tabs).toEqual(['a']);
  });

  it('puts a tab back where it was, and takes a new order', () => {
    expect(seen(putTab(view(['a', 'c'], 'a'), all, 'b', 1))).toEqual(['abc', 'b']);
    expect(seen(orderTabs(view(['a', 'b', 'c'], 'a'), all, ['c', 'a', 'b']))).toEqual(['cab', 'a']);
  });
});
