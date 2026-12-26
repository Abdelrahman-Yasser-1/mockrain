import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, describe, it } from 'vitest';

import type { Role } from '../api/team';
import type { Definition, EndpointDef, HttpRequest } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, renderWithApi, RUNNING } from '../test/fakeApi';
import { MocksScreen } from './MocksScreen';

const fixed = (id: string, method: string, path: string, more: object = {}) => ({ id, type: 'static', method, path, status: 200, body: { ok: true }, ...more }) as EndpointDef;
const definition: Definition = {
  name: 'shop',
  endpoints: [fixed('get.orders', 'GET', '/orders'), fixed('post.orders', 'POST', '/orders'), fixed('get.users', 'GET', '/users')],
};

function setup({ role = 'owner', data = definition, failPut = false, active = {} }: { role?: Role; data?: Definition; failPut?: boolean; active?: Record<string, string> } = {}) {
  const sent = { puts: [] as HttpRequest[], posts: [] as HttpRequest[], picks: [] as [string, string][] };
  const server = { now: data };
  const change = (endpoints: (list: EndpointDef[]) => EndpointDef[]) => {
    server.now = { ...server.now, endpoints: endpoints(server.now.endpoints ?? []) };
  };
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role={role}>
        <MocksScreen backend={RUNNING} />
      </RoleProvider>
    </ToastProvider>,
    makeApi({
      admin: adminRoutes({
        'GET /definition': () => server.now,
        'GET /scenarios': () => ({ active, endpoints: [] }),
        'PUT /scenarios/:id': (request, params) => {
          sent.picks.push([params.id ?? '', (JSON.parse(request.body ?? '{}') as { name: string }).name]);
          return { ok: true };
        },
        'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
        'GET /users': () => ({ users: [], total: 0, skip: 0, limit: 100 }),
        'GET /requests': () => [],
        'POST /endpoints': (request) => {
          sent.posts.push(request);
          change((list) => [...list, JSON.parse(request.body ?? '{}') as EndpointDef]);
          return { ok: true };
        },
        'PUT /endpoints/:id': (request, params) => {
          sent.puts.push(request);
          if (failPut) throw new Error('The disk is full.');
          change((list) => list.map((item) => (item.id === params.id ? (JSON.parse(request.body ?? '{}') as EndpointDef) : item)));
          return { ok: true };
        },
        'DELETE /endpoints/:id': (_request, params) => {
          change((list) => list.filter((item) => item.id !== params.id));
          return { ok: true };
        },
      }),
    }),
  );
  return { sent, change };
}
const strip = () => screen.getByRole('tablist', { name: 'Open routes' });
const tabs = () => screen.queryAllByRole('tab', { name: /^(GET|POST) \// }).map((tab) => tab.getAttribute('aria-label'));
const tab = (name: string | RegExp) => screen.getByRole('tab', { name });
const open = async (name: RegExp) => { await userEvent.click(await screen.findByRole('treeitem', { name })); };
const title = (name: string) => screen.getByRole('heading', { level: 2, name });
const signIn = () => screen.getByRole('switch', { name: 'Needs sign-in' });
const showRules = async () => { await userEvent.click(tab(/^Rules/)); };
const ask = () => screen.getByRole('alertdialog');
const press = async (name: string) => { await userEvent.click(within(ask()).getByRole('button', { name })); };

describe('W3a: the tabs of the open routes', () => {
  it('opens the first route, and each route once, with its method so that one path twice is clear', async () => {
    setup();
    await open(/^POST \/orders/);
    expect(strip()).toBeInTheDocument();
    expect(tabs()).toEqual(['GET /orders', 'POST /orders']);
    expect(tab('POST /orders')).toHaveTextContent('POST/orders');
    expect(tab('POST /orders')).toHaveAttribute('aria-selected', 'true');
    await open(/^GET \/orders/);
    expect(tabs()).toEqual(['GET /orders', 'POST /orders']);
    expect(title('GET /orders')).toBeInTheDocument();
    await userEvent.click(tab('POST /orders'));
    expect(title('POST /orders')).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /^POST \/orders/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('closes a tab with its button and with the middle button, and keeps the focus near', async () => {
    setup();
    await open(/^POST \/orders/);
    await open(/^GET \/users/);
    await userEvent.click(screen.getByRole('button', { name: 'Close GET /users' }));
    expect(tabs()).toEqual(['GET /orders', 'POST /orders']);
    expect(tab('POST /orders')).toHaveFocus();
    fireEvent(tab('GET /orders'), new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(tabs()).toEqual(['POST /orders']);
    await userEvent.click(screen.getByRole('button', { name: 'Close POST /orders' }));
    expect(tabs()).toEqual([]);
    expect(screen.getByRole('heading', { name: 'No route is open' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open or add a route' })).toHaveFocus();
    expect(screen.queryByRole('treeitem', { selected: true })).toBeNull();
  });

  it('opens and adds routes from its + and from the empty page', async () => {
    setup();
    await screen.findByRole('tree');
    await userEvent.click(screen.getByRole('button', { name: 'Open or add a route' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Open a route…' }));
    expect(screen.getByRole('searchbox', { name: 'Filter routes' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Open or add a route' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'New route…' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Add routes' })).toBeInTheDocument();
    // Add routes is not a tab. A route leaves it.
    expect(tab('GET /orders')).toHaveAttribute('aria-selected', 'false');
    await userEvent.click(tab('GET /orders'));
    expect(title('GET /orders')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close GET /orders' }));
    await userEvent.click(screen.getByRole('button', { name: 'New route…' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Add routes' })).toBeInTheDocument();
  });

  it('offers a viewer only to open', async () => {
    setup({ role: 'viewer' });
    await screen.findByRole('tree');
    await userEvent.click(screen.getByRole('button', { name: 'Open a route' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Open a route…']);
  });

  it('keeps the view of each tab', async () => {
    setup();
    await screen.findByRole('tree');
    await userEvent.click(tab('Mock response'));
    await open(/^POST \/orders/);
    expect(tab('Mock response')).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(tab('Checks'));
    await userEvent.click(tab('GET /orders'));
    expect(tab('Mock response')).toHaveAttribute('aria-selected', 'true');
  });
});

describe('W3a-AC-1: unsaved edits', () => {
  const editTwo = async () => {
    await screen.findByRole('tree');
    await showRules();
    await userEvent.click(signIn());
    await open(/^POST \/orders/);
    await userEvent.click(tab('Settings'));
    await userEvent.type(screen.getByRole('textbox', { name: /^Note/ }), 'Places an order');
  };

  it('stay in two routes while moving between their tabs, each marked', async () => {
    setup();
    await editTwo();
    expect(tabs()).toEqual(['GET /orders, Unsaved edits', 'POST /orders, Unsaved edits']);
    await userEvent.click(tab(/^GET \/orders/));
    expect(signIn()).toBeChecked();
    await userEvent.click(tab(/^POST \/orders/));
    expect(screen.getByRole('textbox', { name: /^Note/ })).toHaveValue('Places an order');
  });

  it('ask before their tab closes; Cancel keeps the tab, Discard drops the edits', async () => {
    const { sent } = setup();
    await editTwo();
    await userEvent.click(screen.getByRole('button', { name: 'Close POST /orders' }));
    expect(ask()).toHaveAccessibleName('Save the changes to POST /orders?');
    await press('Cancel');
    expect(tabs()).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Close POST /orders' }));
    await press('Discard');
    expect(tabs()).toEqual(['GET /orders, Unsaved edits']);
    await open(/^POST \/orders/);
    expect(tabs()).toEqual(['GET /orders, Unsaved edits', 'POST /orders']);
    expect(title('POST /orders')).toBeInTheDocument();
    expect(sent.puts).toHaveLength(0);
  });

  it('are saved with one request for a route, for all closed tabs after one question', async () => {
    const { sent } = setup();
    await editTwo();
    fireEvent.contextMenu(tab(/^POST \/orders/), { clientX: 5, clientY: 5 });
    await userEvent.click(screen.getByRole('menuitem', { name: 'Close all' }));
    expect(ask()).toHaveAccessibleName('Save the changes to 2 routes?');
    await press('Save');
    await waitFor(() => { expect(tabs()).toEqual([]); });
    expect(sent.puts.map((request) => JSON.parse(request.body ?? '{}') as unknown)).toEqual([
      expect.objectContaining({ id: 'get.orders', auth: 'bearer', body: { ok: true } }),
      expect.objectContaining({ id: 'post.orders', summary: 'Places an order' }),
    ]);
  });

  it('W3c: are put on top of what was saved elsewhere, and the active response stays active under its new name', async () => {
    const data = { ...definition, endpoints: [fixed('get.orders', 'GET', '/orders', { scenarios: { late: { status: 504 } } })] };
    const { sent, change } = setup({ data, active: { 'get.orders': 'late' } });
    await screen.findByRole('tree');
    await userEvent.click(tab('Mock response'));
    await userEvent.click(screen.getByRole('button', { name: 'More for late' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Name of this response' }), 'r');
    change((list) => list.map((item) => ({ ...item, summary: 'Written by an agent' })));
    await userEvent.click(screen.getByRole('button', { name: 'Close GET /orders' }));
    await press('Save');
    await waitFor(() => { expect(tabs()).toEqual([]); });
    expect(sent.puts.map((request) => JSON.parse(request.body ?? '{}') as unknown)).toEqual([fixed('get.orders', 'GET', '/orders', { scenarios: { later: { status: 504 } }, summary: 'Written by an agent' })]);
    expect(sent.picks).toEqual([['get.orders', 'later']]);
  });

  it('that cannot be saved keep their tab, on the view that needs a fix', async () => {
    const { sent } = setup();
    await screen.findByRole('tree');
    await userEvent.click(tab('Settings'));
    await userEvent.clear(screen.getByPlaceholderText('/products/:id'));
    await open(/^GET \/users/);
    await userEvent.click(screen.getByRole('button', { name: 'Close GET /orders' }));
    await press('Save');
    expect(await screen.findByText('GET /orders was not saved. A path starts with "/" and has no spaces, "?" or "#".')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Edit GET /orders' })).toBeInTheDocument();
    expect(tabs()).toEqual(['GET /orders, Unsaved edits', 'GET /users']);
    expect(sent.puts).toHaveLength(0);
  });

  it('stay when the save fails', async () => {
    setup({ failPut: true });
    await screen.findByRole('tree');
    await showRules();
    await userEvent.click(signIn());
    await userEvent.click(screen.getByRole('button', { name: 'Close GET /orders' }));
    await press('Save');
    expect(await screen.findByText(/^GET \/orders was not saved\. .*disk is full/)).toBeInTheDocument();
    expect(tabs()).toEqual(['GET /orders, Unsaved edits']);
    expect(signIn()).toBeChecked();
  });

  it('of a new route wait too, until Cancel', async () => {
    setup();
    const add = async () => { await userEvent.click(await screen.findByRole('button', { name: 'New route' })); };
    await add();
    await userEvent.type(screen.getByPlaceholderText('/products/:id'), '/ping');
    await userEvent.click(tab('GET /orders'));
    await add();
    expect(screen.getByPlaceholderText('/products/:id')).toHaveValue('/ping');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await add();
    expect(screen.getByPlaceholderText('/products/:id')).toHaveValue('');
  });

  it('are kept, and it is said, when the route was saved again since', async () => {
    const { change } = setup();
    await screen.findByRole('tree');
    await showRules();
    await userEvent.click(signIn());
    expect(screen.queryByText(/saved again/)).toBeNull();
    change((list) => list.map((item) => (item.id === 'get.orders' ? ({ ...item, request: { example: { page: 2 } } } as EndpointDef) : item)));
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(await screen.findByText('This route was saved again after you started these edits. Your edits are kept on top of it.')).toBeInTheDocument();
    expect(signIn()).toBeChecked();
  });
});

describe('W3a: a route that goes away', () => {
  it('Delete closes its tab, and Undo brings back the route, the tab in its place and the edits', async () => {
    setup();
    await open(/^POST \/orders/);
    await showRules();
    await userEvent.click(signIn());
    await open(/^GET \/users/);
    fireEvent.contextMenu(screen.getByRole('treeitem', { name: /^POST \/orders/ }), { clientX: 5, clientY: 5 });
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await waitFor(() => { expect(tabs()).toEqual(['GET /orders', 'GET /users']); });
    expect(title('GET /users')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => { expect(tabs()).toEqual(['GET /orders', 'POST /orders, Unsaved edits', 'GET /users']); });
    expect(tab(/^POST \/orders/)).toHaveAttribute('aria-selected', 'true');
    expect(signIn()).toBeChecked();
  });

  it('removed somewhere else, its tab goes; with unsaved edits a notice can bring both back', async () => {
    const { change, sent } = setup();
    await open(/^POST \/orders/);
    await showRules();
    await userEvent.click(signIn());
    await open(/^GET \/users/);
    change((list) => list.filter((item) => item.id === 'get.orders'));
    act(() => { window.dispatchEvent(new Event('focus')); });
    await waitFor(() => { expect(tabs()).toEqual(['GET /orders']); });
    expect(screen.getByText('POST /orders was deleted somewhere else. You had unsaved edits in it.')).toBeInTheDocument();
    expect(screen.queryByText(/GET \/users was deleted/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => { expect(tabs()).toEqual(['GET /orders', 'POST /orders, Unsaved edits']); });
    expect(JSON.parse(sent.posts[0]?.body ?? '{}')).toMatchObject({ id: 'post.orders' });
  });
});
