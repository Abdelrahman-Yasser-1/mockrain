import { readFileSync } from 'node:fs';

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

it('W5: Help is a page of its own at the foot, and shows its key', async () => {
  open('help');
  expect(button('Help')).toHaveAttribute('aria-current', 'page');
  expect(button('Help')).toHaveAttribute('title', 'Help (F1)');
  expect(button('More')).not.toHaveAttribute('aria-current');
  await userEvent.click(button('Help'));
  expect(onSelect).toHaveBeenCalledWith('help');
});

// No layout here, so this adds up what the stylesheets say. `scripts/design-shots.mjs` measures it in a browser.
it('W2-AC-3: in a window of 800 by 600 every button of the bar fits beside the header and the status bar', () => {
  const css = readFileSync('src/yard/bar/bar.css', 'utf8');
  const tokens = readFileSync('src/design/tokens.css', 'utf8');
  const low = css.slice(css.indexOf('(min-width: 741px) and (max-height: 719px)'), css.indexOf('@media (max-width: 740px)'));
  const px = (text: string, rule: RegExp) => {
    const value = rule.exec(text)?.[1];
    if (value === undefined) throw new Error(`No ${rule.source}`);
    return Number(value);
  };
  const nav = open();
  const buttons = within(nav).getAllByRole('button').length;
  expect(buttons).toBe(9);
  const line = px(css, /\[role='separator'\] \{[^}]*height: (\d+)px/) + 2 * px(css, /\[role='separator'\] \{[^}]*margin: (\d+)px/);
  const needs =
    2 * px(low, /\.yard-bar \{[^}]*padding-block: (\d+)px/) +
    buttons * px(low, /> button \{[^}]*min-height: (\d+)px/) +
    line +
    buttons * px(low, /\.yard-bar \{[^}]*gap: (\d+)px/);
  const room = 600 - px(tokens, /--md-titleBar: (\d+)px/) - px(tokens, /--md-statusBar: (\d+)px/);
  expect(needs).toBeLessThanOrEqual(room);
});
