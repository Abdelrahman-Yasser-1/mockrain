import { expect, it, vi } from 'vitest';

import { commandMenu } from './commandMenu';
import { createRegistry } from './registry';
import { context as base, makeActions } from './testFixtures';

it('W2: a menu of commands has their names, keys and reasons, and runs them through the window', () => {
  const context = { ...base, name: 'shop', running: false, canManage: false };
  const run = vi.fn();
  const items = commandMenu({ commands: createRegistry(makeActions(), [], context), context, run }, [
    { id: 'backend:start-stop', label: 'Start' },
    { id: 'line', separator: true },
    { id: 'go:settings', current: true, detail: 'Of shop' },
    { id: 'nothing-like-this' },
  ]);
  expect(items).toMatchObject([
    { id: 'backend:start-stop', label: 'Start', shortcut: '⇧⌘S', disabledReason: 'Only an admin of this backend can do this' },
    { id: 'line', separator: true },
    { id: 'go:settings', label: 'Settings', shortcut: '⌘,', disabledReason: undefined, current: true, detail: 'Of shop' },
  ]);
  const settings = items[2];
  if (settings && 'onSelect' in settings) settings.onSelect();
  expect(run).toHaveBeenCalledWith('go:settings');
});
