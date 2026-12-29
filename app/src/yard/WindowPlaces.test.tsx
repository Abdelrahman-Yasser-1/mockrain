import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RunnerHistoryEntry } from '../api/admin-api.gen';
import type { BackendStatus, RequestEntry } from '../api/types';
import type { MenuEntry, MenuModel } from '../commands/menu';
import { loadDrafts, newTab, saveDrafts } from '../requests/model';
import { adminRoutes, makeApi, renderWithApi, RUNNING, STOPPED, type RouteHandler } from '../test/fakeApi';
import { bar, barButton, openPlace } from '../test/window';
import { loadPlace } from './PlaceView';
import { initialSignalState, loadSignalState, saveSignalState, signalReducer, type Place } from './signalStore';
import { Window } from './Window';

/** "Where everything lives" in Phase W of the spec: the name each place has everywhere, and its key with ⌘ or Ctrl. */
const SPEC = [
  ['Routes', '1'],
  ['History', '2'],
  ['Traffic', '3'],
  ['Simulate', '4'],
  ['Data', '5'],
  ['Content', '6'],
  ['Requests', '7'],
  ['Home', '0'],
  ['Settings', ','],
  ['Agents', null],
  ['Share', null],
  ["What's new", null],
  ['About', null],
] as const;
const BLOG: BackendStatus = { ...RUNNING, path: '/work/blog', name: 'blog', port: 8557 };
const sent: RunnerHistoryEntry = {
  at: '2026-12-25T10:00:00.000Z',
  request: { method: 'POST', url: 'https://staging.example.com/v1/orders', headers: [] },
  environment: 'Staging',
  status: 201,
  totalMs: 14,
};
const products = { name: 'products', fields: [{ name: 'title', type: 'string' }] };
const logo = { id: 'logo.png', url: '/media/logo.png', originalName: 'logo.png', mime: 'image/png', size: 10, createdAt: sent.at };

/** What's new and About load when they first open, so the page is waited for. */
const onPage = async (name: string) => {
  expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument();
};
const press = (key: string) => fireEvent.keyDown(document, { key, metaKey: true });
const startIn = (place: Place, backend = RUNNING.path) => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend, place }));
};

function openWindow(list: readonly BackendStatus[], routes: Record<string, RouteHandler> = {}, overrides: Parameters<typeof makeApi>[0] = {}) {
  const admin = adminRoutes({
    'GET /definition': () => ({ name: 'shop', port: 8556, endpoints: [], collections: [products] }),
    'GET /collections': () => [products],
    'GET /data/:collection': () => ({ rows: [], total: 0, skip: 0, limit: 50 }),
    'GET /media': () => ({ items: [logo], total: 1, skip: 0, limit: 60 }),
    'GET /media/usage': () => ({ files: 1, bytes: 10, maxBytes: 100 }),
    'GET /media/:id/used-by': () => ({ uses: [{ kind: 'record', collection: 'products', id: 1, field: 'image', label: 'Lamp' }] }),
    'GET /content/config': () => ({ mount: '/content', locales: ['en'], defaultLocale: 'en', versionsKept: 10 }),
    'GET /content/types': () => [],
    'GET /runner/requests': () => ({ collections: [], problems: [] }),
    'GET /runner/environments': () => ({ environments: [{ name: 'Local', builtIn: true, variables: [] }, { name: 'Staging', variables: [] }], problems: [] }),
    'GET /runner/history': () => [sent],
    ...routes,
  });
  return renderWithApi(<Window />, makeApi({ admin, listBackends: () => Promise.resolve([...list]), ...overrides }));
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.os = 'macos';
});
afterEach(() => {
  delete document.documentElement.dataset.os;
});

describe('T17.K3 a place that was loaded ahead', () => {
  it('K3-AC-1: opens without a stand-in, which would stay for 300 ms', async () => {
    await loadPlace('simulate');
    openWindow([RUNNING]);
    await screen.findByRole('listitem', { name: 'shop' });
    fireEvent.click(barButton('Simulate'));
    expect(screen.queryByRole('status', { name: 'Reading Simulate' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Simulate' })).toBeInTheDocument();
  });
});

describe('W2-AC-1: every place opens in every way, and all of them open the same page', () => {
  const ready = async (overrides: Parameters<typeof makeApi>[0] = {}) => {
    openWindow([STOPPED], {}, overrides);
    await screen.findByRole('listitem', { name: 'shop' });
  };
  it('from the bar and from More, which mark the open one', async () => {
    await ready();
    const inBar = within(bar()).getAllByRole('button').map((button) => button.textContent);
    expect(inBar).toEqual(['Home', 'Routes', 'Traffic', 'Simulate', 'Data', 'Requests', 'More']);
    await userEvent.click(barButton('More'));
    expect(screen.getAllByRole('menuitem').map((item) => item.getAttribute('aria-label'))).toEqual([...SPEC.map(([name]) => name).filter((name) => !inBar.includes(name)), 'Help']);
    await userEvent.keyboard('{Escape}');
    for (const [name] of SPEC) {
      await openPlace(name);
      await onPage(name);
      if (inBar.includes(name)) expect(within(bar()).getByRole('button', { current: 'page' })).toHaveAccessibleName(name);
      else {
        await userEvent.click(barButton('More'));
        expect(screen.getByRole('menuitem', { current: true })).toHaveAccessibleName(name);
        await userEvent.keyboard('{Escape}');
      }
    }
  });
  it('with its key', async () => {
    await ready();
    for (const [name, key] of SPEC) {
      if (key === null) continue;
      press(key);
      await onPage(name);
    }
  });
  it('from Quick open', async () => {
    await ready();
    for (const [name] of SPEC) {
      press('k');
      await userEvent.type(screen.getByRole('combobox'), `>${name}`);
      await userEvent.click(screen.getByRole('option', { name: name === 'About' ? 'About Mockrain' : name }));
      await onPage(name);
    }
  });
  it('from the menu of the desktop app', async () => {
    let choose: (id: string) => void = () => undefined;
    const setMenu = vi.fn<(model: MenuModel) => Promise<void>>(() => Promise.resolve());
    await ready({
      setMenu,
      onMenuCommand: (handler) => {
        choose = handler;
        return Promise.resolve(() => undefined);
      },
    });
    const all = (entries: MenuModel): MenuEntry[] => entries.flatMap((entry) => [entry, ...all(entry.children ?? [])]);
    for (const [name, key] of SPEC) {
      const entry = all(setMenu.mock.lastCall?.[0] ?? []).find((item) => item.title === (name === 'About' ? 'About Mockrain' : name));
      expect(entry).toMatchObject({ enabled: true, ...(key === null ? {} : { shortcut: `⌘${key}` }) });
      act(() => {
        choose(entry?.id ?? '');
      });
      await onPage(name);
    }
  });
});

describe('W2-AC-2: the window comes back where it was', () => {
  it.each(SPEC.flatMap(([name, key]) => (key === null || name === 'Home' ? [] : [[name, key] as const])))('opens %s again after a restart', async (name, key) => {
    const { unmount } = openWindow([STOPPED]);
    await screen.findByRole('listitem', { name: 'shop' });
    press(key);
    unmount();
    openWindow([STOPPED]);
    await screen.findByRole('button', { name: 'Connect' });
    await onPage(name);
  });
  it.each([
    ['endpoints', 'Routes'],
    ['requests', 'Routes'],
    ['content', 'Data'],
    ['runner', 'Requests'],
    ['traffic', 'Traffic'],
    ['settings', 'Settings'],
  ])('a window that the version before left on %s opens on %s', async (place, name) => {
    localStorage.setItem(
      'mockrain.signal.v2',
      JSON.stringify({ version: 2, route: { kind: 'place', backend: STOPPED.path, place }, recentBackends: [STOPPED.path], lastPlace: { [STOPPED.path]: place }, sidebarVisible: true, expanded: [] }),
    );
    openWindow([STOPPED]);
    await screen.findByRole('button', { name: 'Connect' });
    await onPage(name);
  });
});

describe('W3b: a call from Routes', () => {
  const items = { id: 'get.items', type: 'static', method: 'GET', path: '/items', status: 200, summary: 'Every item' } as const;
  const drop = { id: 'del.item', type: 'static', method: 'DELETE', path: '/items/:id', status: 204 } as const;
  const live = { id: 'live', type: 'websocket', method: 'GET', path: '/live/items' } as const;
  const logged = (id: number): RequestEntry => ({ id, at: `2026-12-25T10:00:0${String(id)}.000Z`, method: 'GET', url: '/items', status: 200, ms: 3, matchedBy: 'normal', req: { headers: {} }, res: { headers: {} } });
  const start = (firstStatus=200) => {
    const log = [{...logged(1),status:firstStatus}, logged(2)];
    let heard: Parameters<ReturnType<typeof makeApi>['onRequest']>[0] = () => undefined;
    const tryIt = vi.fn(() => {
      log.push(logged(log.length + 1));
      return Promise.resolve({ status: 200, body: '[]', ms: 3, contentType: 'application/json' });
    });
    openWindow([RUNNING], {
      'GET /definition': () => ({ name: 'shop', port: 8556, endpoints: [items, drop, live], collections: [] }),
      'GET /requests': (request) => log.filter((entry) => entry.id > Number(new URL(request.path, 'http://x').searchParams.get('after') ?? 0)),
    }, {
      tryIt,
      // Traffic gets the log as events: what was before, when it starts to listen.
      onRequest: (listener) => {
        heard = listener;
        return Promise.resolve(() => undefined);
      },
      subscribeRequests: (backend) => {
        for (const entry of log) heard({ backend, entry });
        return Promise.resolve();
      },
    });
    return tryIt;
  };
  const response = () => screen.getByRole('region', { name: 'Last response' });

  it('S3: one click on a failed Home call opens that request in Traffic', async () => {
    start(500);
    await userEvent.click(await screen.findByRole('button', {name:/500 Internal Server Error/}));
    await onPage('Traffic');
    expect(await screen.findByRole('region', {name:'Request detail'})).toBeInTheDocument();
    const rows = within(screen.getByRole('table', {name:'Requests'})).getAllByRole('button', {name:/^[A-Z]+ \//});
    expect(rows.map(row=>row.getAttribute('aria-expanded'))).toEqual(['false','true']);
  });

  it('opens in Traffic, on its own row', async () => {
    startIn('mocks');
    start();
    await userEvent.click(await screen.findByRole('button', { name: 'Send' }));
    await within(response()).findByText('Route · Normal');
    await userEvent.click(within(response()).getByRole('button', { name: 'Open in Traffic' }));
    await onPage('Traffic');
    expect(await screen.findByRole('region', { name: 'Request detail' })).toBeInTheDocument();
    const rows = within(screen.getByRole('table', { name: 'Requests' })).getAllByRole('button', { name: /^[A-Z]+ \// });
    expect(rows.map((row) => row.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false']);
  });

  it('W4: Open route goes from a call in Traffic to its route, and sends nothing', async () => {
    startIn('mocks');
    const tryIt = start();
    await userEvent.click(await screen.findByRole('button', { name: 'Send' }));
    await within(response()).findByText('Route · Normal');
    await userEvent.click(within(response()).getByRole('button', { name: 'Open in Traffic' }));
    await onPage('Traffic');
    const sends = vi.mocked(tryIt).mock.calls.length;
    await userEvent.click(await screen.findByRole('button', { name: 'Open route' }));
    await onPage('Routes');
    expect(await screen.findByRole('group', { name: 'Request' })).toBeInTheDocument();
    expect(tryIt).toHaveBeenCalledTimes(sends);
  });

  it('starts from Quick open in any place: the route opens, is sent once and shows its response', async () => {
    startIn('settings');
    const tryIt = start();
    await onPage('Settings');
    press('k');
    const list = () => screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'));
    // Only words bring them: the list of actions stays short.
    expect(list().filter((name) => name?.startsWith('Send '))).toEqual([]);
    await userEvent.type(screen.getByRole('combobox', { name: 'Quick open' }), 'items');
    await waitFor(() => { expect(list().filter((name) => name?.startsWith('Send '))).toEqual(['Send GET /items', 'Send DELETE /items/:id']); });
    await userEvent.click(screen.getByRole('option', { name: 'Send GET /items' }));
    await onPage('Routes');
    expect(await screen.findByText('Route · Normal')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Address' })).toHaveFocus();
    expect(tryIt).toHaveBeenCalledTimes(1);
    // A form for a new route gives way to the route that is asked for.
    await userEvent.click(screen.getByRole('button', { name: 'New route' }));
    press('k');
    await userEvent.type(screen.getByRole('combobox', { name: 'Quick open' }), 'send get /items{Enter}');
    await waitFor(() => { expect(tryIt).toHaveBeenCalledTimes(2); });
    expect(screen.queryByRole('region', { name: 'Add routes' })).toBeNull();
    await openPlace('Traffic');
    await openPlace('Routes');
    expect(await screen.findByRole('region', { name: 'Last response' })).toHaveTextContent('Route · Normal');
    expect(tryIt).toHaveBeenCalledTimes(2);
  });
});

describe('W5: routes in Quick open', () => {
  const items = { id: 'get.items', type: 'static', method: 'GET', path: '/items', status: 200 } as const;
  const orders = { id: 'get.orders', type: 'static', method: 'GET', path: '/v1/orders/:id/lines', status: 200 } as const;
  const routes = { 'GET /definition': () => ({ name: 'shop', port: 8556, endpoints: [items, orders], collections: [] }) };
  const find = async (text: string) => {
    press('k');
    await userEvent.type(screen.getByRole('combobox', { name: 'Quick open' }), text);
  };

  it('W5-AC-3: a part of the path and Enter open the route, from a place, from Help and from Home', async () => {
    startIn('settings');
    openWindow([RUNNING], routes);
    await onPage('Settings');
    for (const leave of [undefined, 'Help', 'Home']) {
      if (leave !== undefined) {
        await openPlace(leave);
        await onPage(leave);
      }
      await find('orders/:id');
      expect(await screen.findByRole('option', { name: 'GET /v1/orders/:id/lines' })).toHaveAttribute('aria-selected', 'true');
      await userEvent.keyboard('{Enter}');
      await onPage('Routes');
      expect(await screen.findByRole('tab', { name: /\/v1\/orders\/:id\/lines/, selected: true })).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: 'Address' })).toHaveFocus();
    }
    // It opens the route, and sends nothing.
    expect(screen.queryByText(/^Route · /)).toBeNull();
  });
  it('New route opens the form in any place, also when Routes is open already', async () => {
    startIn('settings');
    openWindow([RUNNING], routes);
    await onPage('Settings');
    for (const again of [false, true]) {
      if (again) await userEvent.click(await screen.findByRole('treeitem', { name: /^GET \/items/ }));
      await find('zzz');
      await userEvent.click(screen.getByRole('option', { name: 'New route' }));
      await onPage('Routes');
      const form = await screen.findByRole('region', { name: 'Add routes' });
      await waitFor(() => { expect(form).toContainElement(document.activeElement as HTMLElement); });
    }
  });
  it('W9: the call of a route opens in Requests as it was edited', async () => {
    startIn('mocks');
    openWindow([RUNNING], routes);
    await userEvent.click(await screen.findByRole('treeitem', { name: /^GET \/items/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add query param' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Query param name 1' }), 'limit');
    await userEvent.type(screen.getByRole('textbox', { name: 'Query param value 1' }), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Open in Requests' }));
    await onPage('Requests');
    expect(loadDrafts(RUNNING.path).tabs.map((tab) => tab.input.request)).toEqual([{ method: 'GET', url: '{{baseUrl}}/items?limit=5', headers: [] }]);
  });
  it('says why New route cannot be used while the backend is stopped', async () => {
    startIn('settings', STOPPED.path);
    openWindow([STOPPED]);
    await onPage('Settings');
    press('k');
    const last = screen.getAllByRole('option').at(-1);
    expect(last).toHaveAccessibleName('New route');
    expect(last).toHaveAttribute('aria-disabled', 'true');
    expect(last).toHaveTextContent('Start shop first');
  });
});

describe('W2: going from one place to another', () => {
  it('a request opened from History opens in Requests, with the environment it was sent with', async () => {
    startIn('history');
    openWindow([RUNNING]);
    await userEvent.click(within(await screen.findByRole('table', { name: 'Sent requests' })).getByRole('button'));
    await userEvent.click(screen.getByRole('button', { name: 'Open in Requests' }));
    await onPage('Requests');
    expect(await screen.findByRole('button', { name: 'Environment: Staging' })).toBeInTheDocument();
    expect(loadDrafts(RUNNING.path).tabs.map((tab) => tab.input.request.url)).toEqual([sent.request.url]);
  });
  it('a file leads to the table of the record that uses it', async () => {
    startIn('content');
    openWindow([RUNNING], { 'GET /collections': () => [{ name: 'orders', fields: [] }, products] });
    await userEvent.click(await screen.findByRole('button', { name: 'Media' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Open the products table, record 1' }));
    await onPage('Data');
    expect(within(await screen.findByRole('navigation', { name: 'Data sections' })).getByRole('button', { current: 'page' })).toHaveTextContent('products');
  });
  it('Change port opens Server and HTTPS, also when Settings shows another section', async () => {
    startIn('settings');
    openWindow([{ ...STOPPED, state: 'error', error: 'Port 8556 is in use' }]);
    const sections = await screen.findByRole('navigation', { name: 'Settings sections' });
    await userEvent.click(within(sections).getByRole('button', { name: 'Backup' }));
    await userEvent.click(within(screen.getByRole('alert', { name: 'Backend status' })).getByRole('button', { name: 'Change port' }));
    expect(within(sections).getByRole('button', { current: 'page' })).toHaveAccessibleName(/^Server and HTTPS/);
  });
  it('choosing the open place again keeps a record that is not saved, and asks nothing', async () => {
    startIn('data');
    openWindow([RUNNING]);
    await userEvent.click((await screen.findAllByRole('button', { name: 'New record' }))[0] as HTMLElement);
    await userEvent.type(await screen.findByRole('textbox', { name: /^title/i }), 'Lamp');
    press('5');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('textbox', { name: /^title/i })).toHaveValue('Lamp');
  });
  it('⌘E waits for the answer about an unsaved record before it opens the environments', async () => {
    startIn('data');
    openWindow([RUNNING]);
    await userEvent.click((await screen.findAllByRole('button', { name: 'New record' }))[0] as HTMLElement);
    await userEvent.type(await screen.findByRole('textbox', { name: /^title/i }), 'Lamp');
    press('e');
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard changes' }));
    await onPage('Requests');
    expect(await screen.findByRole('group', { name: 'Environment menu' })).toBeInTheDocument();
  });
  it('switching the backend in Requests shows that backend its own open requests', async () => {
    const tab = (name: string, url: string) => newTab({ request: { method: 'GET', url, headers: [] } }, name);
    for (const [backend, name] of [[RUNNING, 'Shop request'], [BLOG, 'Blog request']] as const) {
      const open = tab(name, `https://127.0.0.1/${name}`);
      saveDrafts(backend.path, { tabs: [open], active: open.id });
    }
    startIn('runner');
    openWindow([RUNNING, BLOG]);
    expect(await screen.findByRole('tab', { name: /Shop request/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Switch backend: shop' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /^blog/ }));
    expect(await screen.findByRole('tab', { name: /Blog request/ })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Shop request/ })).toBeNull();
    expect(loadDrafts(BLOG.path).tabs.map((item) => item.name)).toEqual(['Blog request']);
  });
  it('a place chosen on Home opens on the backend used last', async () => {
    startIn('traffic', BLOG.path);
    saveSignalState(signalReducer(loadSignalState(), { type: 'home' }));
    openWindow([RUNNING, BLOG]);
    await screen.findByRole('listitem', { name: 'blog' });
    press('4');
    await onPage('Simulate');
    expect(screen.getByRole('button', { name: 'Switch backend: blog' })).toBeInTheDocument();
  });
});

it('W2: the status bar follows the place, and its Help opens the page of the bar', async () => {
  startIn('runner');
  openWindow([RUNNING, BLOG]);
  const status = within(await screen.findByRole('group', { name: 'Status' }));
  await userEvent.click(screen.getByLabelText('Status and help'));
  expect(await status.findByText(/Enter to send$/)).toBeInTheDocument();
  await userEvent.click(status.getByRole('button', { name: /^Traffic/ }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Traffic' })).toBeInTheDocument();
  expect(status.queryByText(/Enter to send$/)).toBeNull();
  await userEvent.click(screen.getByLabelText('Status and help'));
  await userEvent.click(status.getByRole('button', { name: 'Help' }));
  await onPage('Help');
  expect(barButton('More')).toHaveAttribute('aria-current', 'true');
  await openPlace('Home');
  await userEvent.click(screen.getByLabelText('Status and help'));
  expect(status.getAllByRole('button').map((item) => item.textContent)).toEqual(['Traffic', 'Help']);
});
