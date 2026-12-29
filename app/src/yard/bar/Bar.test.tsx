import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';

import { createRegistry } from '../../commands/registry';
import { context as base, makeActions } from '../../commands/testFixtures';
import { makeApi, renderWithApi } from '../../test/fakeApi';
import type { Destination } from '../signalStore';
import { Bar } from './Bar';

const onSelect = vi.fn();
const run = vi.fn();
const context = base;
function open(current: Destination = 'mocks') {
  renderWithApi(<Bar current={current} menus={{ commands: createRegistry(makeActions(), [], context), context, run }} onSelect={onSelect} />, makeApi());
  return screen.getByRole('navigation', { name: 'Places' });
}
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.clearAllMocks();
});

it('S2: holds the six primary places and More', () => {
  const nav = open('traffic');
  expect(within(nav).getAllByRole('button').map((item) => item.textContent)).toEqual([
    'Home', 'Routes', 'Traffic', 'Simulate', 'Data', 'Requests', 'More',
  ]);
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
  button('Home').focus();
  await userEvent.keyboard('{ArrowDown}');
  expect(button('Routes')).toHaveFocus();
  await userEvent.keyboard('{ArrowUp}{ArrowUp}');
  expect(button('More')).toHaveFocus();
  await userEvent.keyboard('{Home}{ArrowRight}');
  expect(button('Routes')).toHaveFocus();
  await userEvent.keyboard('{End}{ArrowLeft}');
  expect(button('Requests')).toHaveFocus();
});

it('W2: More is a menu with the other pages, and shows that one of them is open', async () => {
  open('agents');
  expect(button('More')).toHaveAttribute('aria-current', 'true');
  await userEvent.click(button('More'));
  const menu = screen.getByRole('menu', { name: 'More' });
  expect(within(menu).getAllByRole('menuitem').map((item) => item.getAttribute('aria-label'))).toEqual([
    'History', 'Content', 'Settings', 'Agents', 'Share', "What's new", 'About', 'Help',
  ]);
  expect(within(menu).getByRole('menuitem', { current: true })).toHaveAccessibleName('Agents');
  await userEvent.click(within(menu).getByRole('menuitem', { name: 'Share' }));
  expect(run).toHaveBeenCalledWith('go:share');
  expect(screen.queryByRole('menu')).toBeNull();
});

it('S2: Help keeps F1 in More', async () => {
  open('help');
  await userEvent.click(button('More'));
  const help = screen.getByRole('menuitem', { name: 'Help', current: true });
  expect(help).toHaveTextContent('F1');
  await userEvent.click(help);
  expect(run).toHaveBeenCalledWith('go:help');
});

it('S2: moves the rightmost places to More at 800px', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  try {
    const nav = open('simulate');
    expect(within(nav).getAllByRole('button').map((item) => item.textContent)).toEqual(['Home', 'Routes', 'Traffic', 'More']);
    await userEvent.click(button('More'));
    expect(screen.getByRole('menuitem', { current: true })).toHaveAccessibleName('Simulate');
  } finally {
    vi.unstubAllGlobals();
  }
});
