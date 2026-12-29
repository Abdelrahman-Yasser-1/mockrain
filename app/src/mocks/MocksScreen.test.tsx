import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Role } from '../api/team';
import type { Definition, HttpRequest } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, reply, renderWithApi, RUNNING } from '../test/fakeApi';
import { MocksScreen } from './MocksScreen';

const definition: Definition = {
  name: 'shop',
  basePath: '/api',
  collections: [{ name: 'products', fields: [{ name: 'title', type: 'string' }] }],
  imports: [{ source: 'specs/openapi.yaml', format: 'openapi-3.1', importedAt: '2026-12-01T10:00:00Z', hash: 'x' }],
  endpoints: [
    { id: 'get.products', type: 'crud', method: 'GET', path: '/products', collection: 'products', action: 'list', summary: 'All products' },
    {
      id: 'post.orders',
      type: 'static',
      method: 'POST',
      path: '/orders',
      auth: 'bearer',
      status: 201,
      request: { example: { qty: 1 } },
    },
    { id: 'live.orders', type: 'websocket', method: 'GET', path: '/live/orders' },
  ],
};

const stats = {
  requestsPerMinute: 1,
  total: 15,
  errors: 2,
  errorRate: 0.1,
  collections: {},
  endpoints: [
    { id: 'get.products', count: 12, errors: 0, p50: 3, p95: 5, lastStatus: 200 },
    { id: 'post.orders', count: 3, errors: 2, p50: 3, p95: 5, lastStatus: 402 },
  ],
};

function setup({ role = 'owner', data = definition, active = {}, trust }: { role?: Role; data?: Definition; active?: Record<string, string>; trust?: { required: boolean; trusted: boolean; handlers: number } } = {}) {
  const calls = { posts: [] as HttpRequest[], deletes: [] as HttpRequest[] };
  let current = data;
  const api = makeApi({
    admin: adminRoutes({
      'GET /definition': () => current,
      'GET /scenarios': () => ({ active, endpoints: [] }),
      'GET /stats': () => stats,
      ...(trust === undefined ? {} : { 'GET /trust': () => ({ path: '/work/shop', ...trust }) }),
      'GET /users': () => ({ users: [], total: 0, skip: 0, limit: 100 }),
      'POST /endpoints': (request) => {
        calls.posts.push(request);
        current = { ...current, endpoints: [...(current.endpoints ?? []), JSON.parse(request.body ?? '{}') as never] };
        return { ok: true };
      },
      'DELETE /endpoints/:id': (request, params) => {
        calls.deletes.push(request);
        current = { ...current, endpoints: (current.endpoints ?? []).filter((endpoint) => endpoint.id !== params.id) };
        return { ok: true };
      },
    }),
    tryIt: vi.fn(() => Promise.resolve(reply({ id: 7 }, 201))),
  });
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role={role}>
        <MocksScreen backend={RUNNING} />
      </RoleProvider>
    </ToastProvider>,
    api,
  );
  return { api, calls };
}

const writeText = vi.fn(() => Promise.resolve());
Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
afterEach(() => {
  writeText.mockClear();
});

describe('Mocks', () => {
  it('AC-D1-1: lists each route with its method, path, hits and last status, and the linked spec', async () => {
    setup();
    const list = await screen.findByRole('tree', { name: 'Routes' });
    const options = within(list).getAllByRole('treeitem');
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([
      'Products, 1 route',
      'GET /products, 12 hits, last status 200',
      'Orders, 1 route',
      'POST /orders, 3 hits, last status 402',
      'Live, 1 route',
      'GET /live/orders, 0 hits',
    ]);
    expect(await screen.findByText('openapi.yaml linked')).toBeInTheDocument();
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'GET /products' })).toBeInTheDocument();
  });

  it('AC-D1-2, W3a: the arrow keys move over folders and routes, and Enter opens a route and goes to its title', async () => {
    setup();
    const first = await screen.findByRole('treeitem', { name: /^GET \/products/ });
    first.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    const second = screen.getByRole('treeitem', { name: /^POST \/orders/ });
    expect(second).toHaveFocus();
    expect(screen.getByRole('heading', { level: 2, name: 'GET /products' })).toBeInTheDocument();
    await userEvent.keyboard(' ');
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'POST /orders' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByText(/^Fixed response · Needs sign-in/)).toBeInTheDocument();
    second.focus();
    await userEvent.keyboard('{End}{Enter}');
    expect(screen.getByRole('heading', { level: 2, name: 'GET /live/orders' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Address' })).toHaveFocus();
    expect(within(screen.getByRole('group', { name: 'Request' })).queryByRole('button', { name: 'Send' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Live' })).toHaveAttribute('aria-selected', 'true');
  });

  it('AC-D1-3: the context menu copies the URL and the cURL command, and Send sends the route', async () => {
    const { api } = setup();
    const row = await screen.findByRole('treeitem', { name: /^POST \/orders/ });
    row.focus();
    fireEvent.keyDown(row, { key: 'F10', shiftKey: true });
    const menu = screen.getByRole('menu', { name: 'Actions for POST /orders' });
    expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Send', 'Duplicate', 'Copy URL', 'Copy as cURL', 'Delete']);
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Copy URL' }));
    expect(writeText).toHaveBeenLastCalledWith('https://localhost:8556/api/orders');
    fireEvent.contextMenu(row, { clientX: 10, clientY: 10 });
    await userEvent.click(screen.getByRole('menuitem', { name: 'Copy as cURL' }));
    expect(writeText).toHaveBeenLastCalledWith(
      `curl -X POST 'https://localhost:8556/api/orders' -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' --data-raw '{"qty":1}'`,
    );
    expect(await screen.findByText('Copied the cURL command.')).toBeInTheDocument();
    fireEvent.contextMenu(row, { clientX: 10, clientY: 10 });
    await userEvent.click(screen.getByRole('menuitem', { name: 'Send' }));
    await waitFor(() => {
      expect(api.tryIt).toHaveBeenCalledWith('/work/shop', {
        method: 'POST',
        path: '/api/orders',
        headers: [['Content-Type', 'application/json']],
        body: JSON.stringify({ qty: 1 }, null, 2),
      });
    });
    await waitFor(() => { expect(screen.getByRole('region', { name: 'Last response' })).toHaveTextContent('201'); });
  });

  it('W3b: a DELETE route says what it draws, DEL, and the whole method', async () => {
    setup({ data: { ...definition, endpoints: [{ id: 'del', type: 'static', method: 'DELETE', path: '/orders/:id', status: 204 }] } });
    const row = await screen.findByRole('treeitem', { name: /^DEL \/orders\/:id \(DELETE\)/ });
    expect(row).toHaveTextContent('DEL/orders/:id');
    expect(screen.getByRole('tab', { name: 'DEL /orders/:id (DELETE)' })).toBeInTheDocument();
  });

  it('W3a: the menu of a route does not open the route', async () => {
    setup();
    fireEvent.contextMenu(await screen.findByRole('treeitem', { name: /^POST \/orders/ }), { clientX: 10, clientY: 10 });
    expect(screen.getByRole('menu', { name: 'Actions for POST /orders' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'GET /products' })).toBeInTheDocument();
  });

  it('AC-D1-4: leaves Send out for a live route', async () => {
    setup();
    const row = await screen.findByRole('treeitem', { name: /^GET \/live\/orders/ });
    fireEvent.contextMenu(row, { clientX: 10, clientY: 10 });
    expect(screen.queryByRole('menuitem', { name: 'Send' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Copy URL' })).toBeInTheDocument();
  });

  it('AC-D1-5: Delete removes the route at once and Undo puts it back', async () => {
    const { calls } = setup();
    const row = await screen.findByRole('treeitem', { name: /^POST \/orders/ });
    await userEvent.click(row);
    fireEvent.contextMenu(row, { clientX: 10, clientY: 10 });
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await waitFor(() => {
      expect(screen.queryByRole('treeitem', { name: /^POST \/orders/ })).toBeNull();
    });
    expect(calls.deletes).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2, name: 'GET /products' })).toBeInTheDocument();
    const notice = await screen.findByText('Deleted POST /orders.');
    await userEvent.click(within(notice.parentElement ?? document.body).getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(screen.getByRole('treeitem', { name: /^POST \/orders/ })).toHaveAttribute('aria-selected', 'true');
    });
    expect(JSON.parse(calls.posts[0]?.body ?? '{}')).toMatchObject({ id: 'post.orders', method: 'POST', path: '/orders' });
  });

  it('AC-D1-6: a viewer can copy but not duplicate, delete, import or add', async () => {
    setup({ role: 'viewer' });
    const row = await screen.findByRole('treeitem', { name: /^GET \/products/ });
    fireEvent.contextMenu(row, { clientX: 10, clientY: 10 });
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'Duplicate' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('button', { name: 'New route' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'More route actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Import a file…' })).toBeNull();
  });

  it('AC-D1-7: E8 shows the empty state with the import action first', async () => {
    setup({ data: { name: 'payments', endpoints: [] } });
    expect(await screen.findByText('No routes')).toBeInTheDocument();
    expect(screen.getByText('Routes appear here in folders.')).toBeInTheDocument();
    const empty = screen.getByRole('region', { name: 'Nothing is mocked yet' });
    expect(within(empty).getAllByRole('button').map((button) => button.textContent)).toEqual(['Import a file…', 'New route']);
    expect(screen.queryByText(/linked$/)).toBeNull();
    await userEvent.click(within(empty).getByRole('button', { name: 'Import a file…' }));
    expect(await screen.findByRole('region', { name: 'Add routes' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Import a file' })).toBeChecked();
  });
});

describe('AC-M23: UX-6 the route list shows pinned scenarios', () => {
  it('shows the pinned scenario and its status in the route row, and counts the pins in the header', async () => {
    const pinned: Definition = {
      ...definition,
      endpoints: (definition.endpoints ?? []).map((endpoint) =>
        endpoint.id === 'get.products' ? { ...endpoint, scenarios: { unauthorized: { status: 401, body: { message: 'Sign in' } } } } : endpoint,
      ),
    };
    setup({ data: pinned, active: { 'get.products': 'unauthorized' } });
    const routes = await screen.findByRole('tree', { name: 'Routes' });
    const row = await within(routes).findByRole('treeitem', { name: /^GET \/products,.*pinned Unauthorized 401/ });
    expect(row).toHaveTextContent('/products401');
    expect(within(row).getByText('401')).toHaveClass('sky-code', 'warn');
    expect(screen.getByRole('complementary', { name: /Routes/ })).toHaveTextContent('3 routes · 15 hits · 1 pinned');
  });
});

describe('W3a: a row marks a response that is not Normal, and its name says the rest', () => {
  it('shows the status of a pinned scenario, the name of one without a status, and the default response for Normal', async () => {
    const data: Definition = {
      ...definition,
      endpoints: [
        ...(definition.endpoints ?? []).map((endpoint) =>
          endpoint.id === 'get.products'
            ? { ...endpoint, scenarios: { slow_list: { status: 200, delayMs: 900 } } }
            : endpoint.id === 'post.orders'
              ? { ...endpoint, latency: { fixedMs: 250 } }
              : endpoint,
        ),
        { id: 'get.cart', type: 'static', method: 'GET', path: '/cart' },
      ],
    };
    setup({ data, active: { 'get.products': 'slow_list', 'get.cart': 'slow' } });
    const routes = await screen.findByRole('tree', { name: 'Routes' });
    const products = within(routes).getByRole('treeitem', { name: /^GET \/products,/ });
    expect(products).toHaveAccessibleName(/pinned slow_list 200, delay 900 ms$/);
    expect(products).toHaveTextContent('/products200');
    expect(within(routes).getByRole('treeitem', { name: /^GET \/cart,.*pinned Slow/ })).toHaveTextContent('/cart Slow');
    const orders = within(routes).getByRole('treeitem', { name: /^POST \/orders,/ });
    expect(orders).toHaveAccessibleName(/delay 250 ms$/);
    expect(orders).toHaveTextContent('POST/orders201 Created');
    // What the row only says in its name stands in Settings of the open route.
    await userEvent.click(orders);
    await userEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByText('Fixed response · Needs sign-in · 3 hits · last status 402 · delay 250 ms')).toBeInTheDocument();
  });
});

describe('AC-M23: UX-7 Mocks detail puts the tabs first and repeats no header', () => {
  it('shows the counts in the Routes header, the facts of the route in Settings, and no place header', async () => {
    setup();
    const routes = await screen.findByRole('complementary', { name: /Routes/ });
    await waitFor(() => {
      expect(routes).toHaveTextContent('3 routes · 15 hits');
    });
    expect(screen.queryByText(/since it started/)).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(within(screen.getByRole('tabpanel', { name: 'Settings' })).getByText('Table · 12 hits · last status 200')).toBeInTheDocument();
  });

  it('keeps Import and Export in the Routes header menu', async () => {
    setup();
    const routes = await screen.findByRole('complementary', { name: /Routes/ });
    await userEvent.click(within(routes).getByRole('button', { name: 'More route actions' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Import a file…', 'Fold all folders', 'Unfold all folders', 'Export OpenAPI document', 'Export Postman collection', 'Export backend archive (.zip)']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Import a file…' }));
    expect(await screen.findByRole('region', { name: 'Add routes' })).toBeInTheDocument();
  });

  it('hides a description that only names the operation', async () => {
    setup();
    await screen.findByRole('heading', { level: 2, name: 'GET /products' });
    expect(screen.queryByText('All products')).toBeNull();
  });

  it('AC-M1: a handler route reads "Blocked until trusted" while its folder is not trusted', async () => {
    const handlers: Definition = { ...definition, endpoints: [...(definition.endpoints ?? []), { id: 'get.report', type: 'handler', method: 'GET', path: '/report', file: 'report.ts' }] };
    setup({ data: handlers, trust: { required: true, trusted: false, handlers: 1 } });
    const row = await screen.findByRole('treeitem', { name: /^GET \/report.*blocked until trusted$/ });
    expect(within(row).getByText('Blocked')).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /^GET \/products, 12 hits/ })).not.toHaveTextContent('Blocked');
  });

  it('AC-M1: no chip once the folder is trusted', async () => {
    const handlers: Definition = { ...definition, endpoints: [...(definition.endpoints ?? []), { id: 'get.report', type: 'handler', method: 'GET', path: '/report', file: 'report.ts' }] };
    setup({ data: handlers, trust: { required: true, trusted: true, handlers: 1 } });
    await screen.findByRole('treeitem', { name: /^GET \/report/ });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(screen.queryByText('Blocked')).toBeNull();
  });
});

describe('T17.S3b, W3a: the routes filter', () => {
  const words = () => screen.getByRole('searchbox', { name: 'Filter routes' });
  const names = () => within(screen.getByRole('tree', { name: 'Routes' })).queryAllByRole('treeitem', { name: /^[A-Z]+ \// }).map((item) => item.getAttribute('aria-label'));

  it('narrows the routes by words in the method, path or summary, and shows how many match', async () => {
    setup();
    await screen.findByRole('tree', { name: 'Routes' });
    await userEvent.type(words(), 'orders');
    expect(names()).toEqual(['POST /orders, 3 hits, last status 402', 'GET /live/orders, 0 hits']);
    expect(screen.getByText('2 of 3 routes')).toBeInTheDocument();
    await userEvent.type(words(), ' get');
    expect(names()).toEqual(['GET /live/orders, 0 hits']);
    await userEvent.clear(words());
    await userEvent.type(words(), 'all prod');
    expect(names()).toEqual(['GET /products, 12 hits, last status 200']);
  });

  it('has the other filters behind one button that counts the ones in use', async () => {
    setup({ active: { 'get.products': 'serverError' } });
    await screen.findByRole('tree', { name: 'Routes' });
    await userEvent.click(screen.getByRole('button', { name: 'More filters' }));
    const more = within(screen.getByRole('dialog', { name: 'More filters' }));
    await userEvent.selectOptions(more.getByRole('combobox', { name: 'Method' }), 'GET');
    expect(names()).toEqual(['GET /products, 12 hits, last status 200, pinned Server error 500', 'GET /live/orders, 0 hits']);
    await userEvent.selectOptions(more.getByRole('combobox', { name: 'Last status' }), 'none');
    expect(names()).toEqual(['GET /live/orders, 0 hits']);
    expect(screen.getByRole('button', { name: 'More filters, 2 in use' })).toHaveTextContent('2');
    await userEvent.selectOptions(more.getByRole('combobox', { name: 'Last status' }), 'all');
    await userEvent.click(more.getByRole('checkbox', { name: 'Pinned response only' }));
    expect(names()).toEqual(['GET /products, 12 hits, last status 200, pinned Server error 500']);
    await userEvent.click(more.getByRole('button', { name: 'Reset filters' }));
    expect(names()).toHaveLength(3);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'More filters' })).toHaveFocus();
  });

  it('opens a folder with a match without changing what is folded', async () => {
    setup();
    await userEvent.click(await screen.findByRole('treeitem', { name: 'Orders, 1 route' }));
    expect(screen.queryByRole('treeitem', { name: /^POST/ })).toBeNull();
    await userEvent.type(words(), 'post');
    expect(names()).toEqual(['POST /orders, 3 hits, last status 402']);
    await userEvent.keyboard('{Escape}');
    expect(words()).toHaveValue('');
    expect(screen.getByRole('treeitem', { name: 'Orders, 1 route' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('says when nothing matches and clears the filter in one step', async () => {
    setup();
    await screen.findByRole('tree', { name: 'Routes' });
    await userEvent.type(words(), 'nothing-here');
    expect(screen.getByText('No route matches')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear the filter' }));
    expect(words()).toHaveValue('');
    expect(words()).toHaveFocus();
    expect(names()).toHaveLength(3);
  });

  it('goes down from the filter into the tree', async () => {
    setup();
    await screen.findByRole('tree', { name: 'Routes' });
    await userEvent.type(words(), 'live');
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('treeitem', { name: 'Live, 1 route' })).toHaveFocus();
  });
});

describe('W3a: folding every folder', () => {
  it('folds and unfolds them from the menu of the tree', async () => {
    setup();
    await screen.findByRole('tree', { name: 'Routes' });
    await userEvent.click(screen.getByRole('button', { name: 'More route actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Fold all folders' }));
    expect(screen.getAllByRole('treeitem')).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: 'More route actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Unfold all folders' }));
    expect(screen.getAllByRole('treeitem')).toHaveLength(6);
  });
});
