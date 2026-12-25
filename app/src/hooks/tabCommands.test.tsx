import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { createOpenTabs, OpenTabsContext, tabBeside, useTabCommands } from './tabCommands';

it('W3a: the commands act on the page that shows, with what it does now', () => {
  const tabs = createOpenTabs();
  const wrapper = ({ children }: { children: ReactNode }) => <OpenTabsContext value={tabs}>{children}</OpenTabsContext>;
  const [first, second] = [vi.fn(), vi.fn()];
  const page = renderHook(({ close, count }) => { useTabCommands(count, { close, step: vi.fn() }); }, { wrapper, initialProps: { close: first, count: 1 } });
  expect(tabs.count()).toBe(1);
  page.rerender({ close: second, count: 2 });
  expect(tabs.count()).toBe(2);
  tabs.run.close();
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledOnce();
  page.unmount();
  expect(tabs.count()).toBe(0);
  tabs.run.close();
  expect(second).toHaveBeenCalledOnce();
});

it.each([
  [['a', 'b', 'c'], 'a', 1, 'b'],
  [['a', 'b', 'c'], 'c', 1, 'a'],
  [['a', 'b', 'c'], 'a', -1, 'c'],
  [['a'], 'a', 1, null],
  [['a', 'b'], null, 1, 'a'],
  [['a', 'b'], null, -1, 'b'],
  [[], null, 1, null],
] as const)('W3a: from %j at %s, %s gives %s', (ids, active, by, expected) => {
  expect(tabBeside(ids, active, by)).toBe(expected);
});
