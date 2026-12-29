import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackendStatus } from '../../api/types';
import { createRegistry, type CommandContext } from '../../commands/registry';
import { context as base, makeActions } from '../../commands/testFixtures';
import { makeApi, renderWithApi, RUNNING, STOPPED } from '../../test/fakeApi';
import { Header, type HeaderProps } from './Header';

const BLOG: BackendStatus = { ...STOPPED, path: '/work/blog', name: 'blog', configuredPort: 8557 };
const run = vi.fn();
function open(props: Partial<HeaderProps> = {}, over: Partial<CommandContext> = {}) {
  const backends = props.backends ?? [RUNNING, BLOG];
  const context = { ...base, running: props.backend?.state === 'running', hasProject: props.backend !== undefined, anyRunning: true, ...over };
  return renderWithApi(
    <Header backends={backends} tone="dark" {...props} menus={{ commands: createRegistry(makeActions(), backends, context), context, run }} />,
    makeApi(),
  );
}
const names = () => screen.getAllByRole('menuitem').map((item) => item.getAttribute('aria-label'));
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('W2: the header', () => {
  it('drags the window and shows the wordmark of the tone', () => {
    open();
    expect(screen.getByRole('banner')).toHaveAttribute('data-tauri-drag-region', 'deep');
    expect(screen.getByRole('img', { name: 'Mockrain' })).toBeInTheDocument();
  });

  it('opens Quick open and Connect, and changes the tone, with the commands of the window', async () => {
    open({ backend: RUNNING });
    await userEvent.click(button('Quick open ⌘K'));
    // What it draws is its name, so a person who speaks to the computer can say it.
    expect(button('Quick open ⌘K')).toHaveTextContent('Quick open ⌘K');
    await userEvent.click(button('Connect'));
    await userEvent.click(button('Use light mode'));
    expect(run.mock.calls).toEqual([['app:search'], ['backend:connect'], ['app:appearance:light']]);
  });

  it('has the button for the routes only where there is a list to hide, and says whether it shows', async () => {
    const { unmount } = open({ backend: RUNNING });
    expect(screen.queryByRole('button', { name: 'Show or hide the routes' })).toBeNull();
    unmount();
    open({ backend: RUNNING, routesShown: false });
    expect(button('Show or hide the routes')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button('Show or hide the routes'));
    expect(run).toHaveBeenCalledWith('view:toggle-routes');
  });

  it('says All backends where none is open, with no state and no Connect', () => {
    open();
    expect(button('All backends')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^State/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Connect' })).toBeNull();
  });
});

describe("W2: the backend's name", () => {
  it('opens every backend with its state and port, then the ways to the others', async () => {
    open({ backend: RUNNING });
    await userEvent.click(button('Switch backend: shop'));
    expect(names()).toEqual([
      'shop, Running · :8556', 'blog, Stopped · :8557', 'Home', 'New backend…', 'Open folder…', 'Import…', 'Stop all backends',
    ]);
    expect(screen.getByRole('menuitem', { current: true })).toHaveAccessibleName('shop, Running · :8556');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(run).toHaveBeenCalledWith('open:/work/blog');
    expect(button('Switch backend: shop')).toHaveFocus();
  });

  it('says why a member cannot make a backend', async () => {
    open({ backend: RUNNING }, { canCreate: false });
    await userEvent.click(button('Switch backend: shop'));
    expect(screen.getByRole('menuitem', { name: 'New backend…' })).toHaveAccessibleDescription('Only the owner can create backends');
  });
});

describe('W2: the state of the backend', () => {
  it.each([
    [RUNNING, 'Running · :8556', '●'],
    [STOPPED, 'Stopped', '○'],
    [{ ...STOPPED, state: 'starting' as const }, 'Starting', '▲'],
    [{ ...STOPPED, state: 'error' as const }, 'Could not start', '◆'],
  ])('AC-1: says it with a word and a shape of its own', (backend, words, shape) => {
    open({ backend });
    expect(button(`State: ${words}`)).toHaveTextContent(`${shape}${words.split(' · ')[0] ?? words}`);
  });

  it('starts, restarts and leads to the port, the address and the documentation', async () => {
    open({ backend: RUNNING });
    await userEvent.click(button(/^State/));
    expect(names()).toEqual(['Stop', 'Restart', 'Change port…', 'Copy base URL', 'API documentation']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Change port…' }));
    expect(run).toHaveBeenCalledWith('backend:change-port');
  });

  it('shows what has to wait, or is not allowed, with the reason', async () => {
    const { unmount } = open({ backend: STOPPED });
    await userEvent.click(button(/^State/));
    expect(names()[0]).toBe('Start');
    expect(screen.getByRole('menuitem', { name: 'Restart' })).toHaveAccessibleDescription('Start the backend first');
    expect(screen.getByRole('menuitem', { name: 'Copy base URL' })).toHaveAccessibleDescription('Start a backend to copy its base URL');
    unmount();
    open({ backend: RUNNING }, { canManage: false });
    expect(button('Stop backend')).toBeDisabled();
    await userEvent.click(button(/^State/));
    expect(screen.getByRole('menuitem', { name: 'Stop' })).toHaveAccessibleDescription('Only an admin of this backend can do this');
  });
});

describe('W2: the account of the web dashboard', () => {
  it('is a picture with the initials that opens Profile and Sign out', async () => {
    const account = { name: 'Mona Adel', email: 'mona@example.test', onProfile: vi.fn(), onSignOut: vi.fn() };
    open({ account });
    expect(button('Account: mona@example.test')).toHaveTextContent('MA');
    await userEvent.click(button('Account: mona@example.test'));
    expect(within(screen.getByRole('menu', { name: 'Mona Adel' })).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Profile', 'Sign out']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(account.onSignOut).toHaveBeenCalledOnce();
  });

  it('is not there without accounts', () => {
    open();
    expect(screen.queryByRole('button', { name: /^Account/ })).toBeNull();
  });
});

it('S2: runs copy and stop on the current backend through the registry', async () => {
  open({ backend: RUNNING, address: 'http://localhost:8556' }, { canManage: true });
  await userEvent.click(button('Copy address: http://localhost:8556'));
  await userEvent.click(button('Stop backend'));
  expect(run.mock.calls).toEqual([['backend:copy-address'], ['backend:start-stop']]);
});
