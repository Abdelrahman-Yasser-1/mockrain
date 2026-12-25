import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';

import { createRegistry } from '../../commands/registry';
import { context as base, makeActions } from '../../commands/testFixtures';
import { makeApi, renderWithApi } from '../../test/fakeApi';
import type { Destination } from '../signalStore';
import { Bar } from './Bar';

const onSelect = vi.fn();
const onHelp = vi.fn();
const run = vi.fn();
const context = base;
function open(current: Destination = 'mocks', helpOpen = false) {
  renderWithApi(<Bar current={current} commands={createRegistry(makeActions(), [], context)} context={context} run={run} onSelect={onSelect} helpOpen={helpOpen} onHelp={onHelp} />, makeApi());
  return screen.getByRole('navigation', { name: 'Places' });
}
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.clearAllMocks();
});

it('W2: holds the seven places in their order, a line after Simulate, then More and Help', () => {
  const nav = open('traffic');
  expect(within(nav).getAllByRole('button').map((item) => item.textContent)).toEqual([
    'Routes', 'History', 'Traffic', 'Simulate', 'Data', 'Content', 'Requests', 'More', 'Help',
  ]);
  expect(within(nav).getByRole('separator').previousElementSibling).toBe(button('Simulate'));
  expect(within(nav).getByRole('button', { current: 'page' })).toBe(button('Traffic'));
  expect(button('More')).not.toHaveAttribute('aria-current');
  expect(button('Routes')).toHaveAttribute('title', 'Routes (⌘1)');
});

it('W2: a place opens with a click', async () => {
  open();
  await userEvent.click(button('Data'));
  expect(onSelect).toHaveBeenCalledWith('data');
});

it('W2: the arrow keys, Home and End move between the buttons', async () => {
  open();
  button('Routes').focus();
  await userEvent.keyboard('{ArrowDown}');
  expect(button('History')).toHaveFocus();
  await userEvent.keyboard('{ArrowUp}{ArrowUp}');
  expect(button('Help')).toHaveFocus();
  await userEvent.keyboard('{Home}{ArrowRight}');
  expect(button('History')).toHaveFocus();
  await userEvent.keyboard('{End}{ArrowLeft}');
  expect(button('More')).toHaveFocus();
});

it('W2: More is a menu with the other pages, and shows that one of them is open', async () => {
  open('agents');
  expect(button('More')).toHaveAttribute('aria-current', 'true');
  await userEvent.click(button('More'));
  const menu = screen.getByRole('menu', { name: 'More' });
  expect(within(menu).getAllByRole('menuitem').map((item) => item.getAttribute('aria-label'))).toEqual([
    'Workspace', 'Settings', 'Agents', 'Share', "What's new", 'About',
  ]);
  expect(within(menu).getByRole('menuitem', { current: true })).toHaveAccessibleName('Agents');
  await userEvent.click(within(menu).getByRole('menuitem', { name: 'Share' }));
  expect(run).toHaveBeenCalledWith('go:share');
  expect(screen.queryByRole('menu')).toBeNull();
});

it('W2: Help shows and hides the guide', async () => {
  open('mocks', true);
  expect(button('Help')).toHaveAttribute('aria-expanded', 'true');
  await userEvent.click(button('Help'));
  expect(onHelp).toHaveBeenCalledOnce();
});
