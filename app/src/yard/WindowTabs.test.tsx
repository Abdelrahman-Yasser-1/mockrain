import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Backend } from '../api/client';
import type { MenuEntry, MenuModel } from '../commands/menu';
import { adminRoutes, makeApi, renderWithApi, RUNNING } from '../test/fakeApi';
import { initialSignalState, saveSignalState, signalReducer } from './signalStore';
import { Window } from './Window';

const route = (path: string) => ({ id: `get.${path.slice(1)}`, type: 'static', method: 'GET', path, status: 200 });
let routes = [route('/a'), route('/b'), route('/c')];

/** The desktop app: `choose` is a press on an item of its menu, or on the item's key. */
async function openWindow(more: Partial<Backend> = {}) {
  let choose: (id: string) => void = () => undefined;
  const setMenu = vi.fn<(model: MenuModel) => Promise<void>>(() => Promise.resolve());
  const closeWindow = vi.fn(() => Promise.resolve());
  const view = renderWithApi(
    <Window />,
    makeApi({
      listBackends: () => Promise.resolve([RUNNING]),
      setMenu,
      closeWindow,
      onMenuCommand: (handler) => {
        choose = handler;
        return Promise.resolve(() => undefined);
      },
      admin: adminRoutes({
        'GET /definition': () => ({ name: 'shop', endpoints: routes }),
        'GET /scenarios': () => ({ active: {}, endpoints: [] }),
        'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
      }),
      ...more,
    }),
  );
  await screen.findByRole('tree', { name: 'Routes' });
  await waitFor(() => { expect(setMenu).toHaveBeenCalled(); });
  const entry = (id: string): MenuEntry | undefined => {
    const all = (entries: MenuModel): MenuEntry[] => entries.flatMap((item) => [item, ...all(item.children ?? [])]);
    return all(setMenu.mock.lastCall?.[0] ?? []).find((item) => item.id === id);
  };
  return { ...view, closeWindow, entry, choose: (id: string) => { act(() => { choose(id); }); } };
}
const tabs = () => screen.queryAllByRole('tab', { name: /^GET \// }).map((tab) => `${tab.getAttribute('aria-label') ?? ''}${tab.getAttribute('aria-selected') === 'true' ? '*' : ''}`);
const open = async (path: string) => { await userEvent.click(screen.getByRole('treeitem', { name: new RegExp(`^GET ${path},`) })); };

beforeEach(() => {
  localStorage.clear();
  routes = [route('/a'), route('/b'), route('/c')];
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place: 'mocks' }));
});
afterEach(() => { localStorage.clear(); });

describe('W3a: the keys of the tabs in the desktop app', () => {
  it('Close tab closes the active one, and is off without a tab; Close window closes the window', async () => {
    const { entry, choose, closeWindow } = await openWindow();
    await open('/b');
    expect(tabs()).toEqual(['GET /a', 'GET /b*']);
    await waitFor(() => { expect(entry('tab:close')).toMatchObject({ enabled: true, accelerator: 'CmdOrCtrl+w' }); });
    choose('tab:close');
    expect(tabs()).toEqual(['GET /a*']);
    choose('tab:close');
    expect(tabs()).toEqual([]);
    await waitFor(() => { expect(entry('tab:close')).toMatchObject({ enabled: false, disabledReason: 'Open a route or a request first' }); });
    choose('window:close');
    expect(closeWindow).toHaveBeenCalledOnce();
  });

  it('asks about unsaved edits, and the key does nothing more while it asks', async () => {
    const { choose } = await openWindow();
    await open('/b');
    await userEvent.click(screen.getByRole('tab', { name: 'Rules' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Needs sign-in' }));
    choose('tab:close');
    const question = screen.getByRole('alertdialog', { name: 'Save the changes to GET /b?' });
    choose('tab:close');
    await userEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(tabs()).toEqual(['GET /a', 'GET /b, Unsaved edits*']);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('1 unsaved');
  });

  it('the menu key leaves the tabs behind a dialog alone, also when the page opened the dialog', async () => {
    const { choose } = await openWindow();
    await open('/b');
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    choose('tab:close');
    choose('tab:next');
    expect(tabs()).toEqual(['GET /a', 'GET /b*']);
    dialog.remove();
    choose('app:search');
    choose('tab:close');
    expect(tabs()).toEqual(['GET /a', 'GET /b*']);
    // Quick open itself can still close the tab.
    await userEvent.type(within(screen.getByRole('dialog')).getByRole('combobox'), '>Close tab{Enter}');
    expect(tabs()).toEqual(['GET /a*']);
  });

  it('⌃Tab and ⌃⇧Tab go round the tabs', async () => {
    await openWindow();
    await open('/b');
    await open('/c');
    fireEvent.keyDown(document, { key: 'Tab', ctrlKey: true });
    expect(tabs()).toEqual(['GET /a*', 'GET /b', 'GET /c']);
    fireEvent.keyDown(document, { key: 'Tab', ctrlKey: true, shiftKey: true });
    expect(tabs()).toEqual(['GET /a', 'GET /b', 'GET /c*']);
  });
});

describe('W3a-AC-2: Routes comes back as it was', () => {
  it('has its tabs, folded folders and width after a restart, without a route that is gone', async () => {
    const first = await openWindow();
    await open('/b');
    await open('/c');
    await open('/b');
    await userEvent.click(screen.getByRole('treeitem', { name: 'C, 1 route' }));
    const edge = screen.getByRole('separator', { name: 'Width of the routes' });
    edge.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    first.unmount();
    routes = routes.filter((item) => item.path !== '/a');
    await openWindow();
    expect(tabs()).toEqual(['GET /b*', 'GET /c']);
    expect(screen.getByRole('treeitem', { name: 'C, 1 route' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('separator', { name: 'Width of the routes' })).toHaveAttribute('aria-valuenow', '254');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps no route open when the last tab was closed', async () => {
    const first = await openWindow();
    await userEvent.click(screen.getByRole('button', { name: 'Close GET /a' }));
    first.unmount();
    await openWindow();
    expect(screen.getByRole('heading', { name: 'No route is open' })).toBeInTheDocument();
  });
});
