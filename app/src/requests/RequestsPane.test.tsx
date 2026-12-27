import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RunnerEnvironment, RunnerTree } from '../api/admin-api.gen';
import type { HttpRequest } from '../api/types';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, renderWithApi, type RouteHandler } from '../test/fakeApi';
import { RequestsScreen } from './RequestsScreen';

const summary = (path: string, method = 'GET') => ({ path, name: path.split('/').at(-1) ?? path, method, url: `{{baseUrl}}/${path.toLowerCase()}` });
const tree: RunnerTree = {
  collections: [
    {
      path: 'Shop',
      name: 'Shop',
      folders: [{ path: 'Shop/Cart', name: 'Cart', folders: [], requests: [summary('Shop/Cart/Checkout', 'POST')] }],
      requests: [summary('Shop/Products')],
    },
    { path: 'Drafts', name: 'Drafts', folders: [], requests: [] },
  ],
  problems: [],
};
const environments: RunnerEnvironment[] = [
  { name: 'Local', builtIn: true, variables: [{ name: 'baseUrl', value: 'http://127.0.0.1:8556' }] },
  { name: 'Staging', variables: [{ name: 'baseUrl', value: 'https://staging.example.com' }] },
];
const report = { collection: 'Shop/Cart', startedAt: '2026-12-27T10:00:00Z', totalMs: 4, passed: 0, failed: 0, skipped: 0, results: [] };

function setup(role: 'viewer' | 'owner' = 'owner', routes: Record<string, RouteHandler> = {}) {
  const admin = adminRoutes({
    'GET /runner/requests': () => tree,
    'GET /runner/environments': () => ({ environments, problems: [] }),
    'GET /runner/history': () => [],
    'GET /runner/request': (request) => {
      const path = new URLSearchParams(request.path.split('?')[1]).get('path') ?? '';
      return { path, name: path.split('/').at(-1), request: { method: 'GET', url: `{{baseUrl}}/${path}`, headers: [] } };
    },
    'POST /runner/run': () => report,
    'POST /runner/duplicate': () => ({ path: 'Shop/Products copy', kind: 'request' }),
    ...routes,
  });
  renderWithApi(
    <RoleProvider role={role}>
      <RequestsScreen backend="/work/shop" />
    </RoleProvider>,
    makeApi({ admin }),
  );
  return { bodies: (method: string, path: string) => vi.mocked(admin).mock.calls.map(([, request]) => request).filter((request: HttpRequest) => request.method === method && request.path === path).map((request) => JSON.parse(request.body ?? '{}') as unknown) };
}
const pane = () => screen.getByRole('complementary', { name: 'Saved requests' });
const row = (name: RegExp) => within(pane()).findByRole('treeitem', { name });
const narrow = () => { vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 940px)', addEventListener: vi.fn(), removeEventListener: vi.fn() })); };

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('T17.W6: the saved requests of Requests', () => {
  it('W6-AC-1: are in the tree of Routes, with folders in folders and empty ones too', async () => {
    setup();
    expect(await row(/^Shop, 2 requests/)).toHaveAttribute('aria-level', '1');
    expect(within(pane()).getByRole('tree', { name: 'Saved requests' })).toHaveClass('md-tree');
    expect(await row(/^Cart, 1 request$/)).toHaveAttribute('aria-level', '2');
    expect(await row(/^POST Checkout/)).toHaveAttribute('aria-level', '3');
    expect(await row(/^Drafts, 0 requests/)).toBeInTheDocument();
    expect(within(pane()).getByText('2 requests')).toBeInTheDocument();
  });

  it('opens a request with a press and marks it, and Enter goes on to its address', async () => {
    setup();
    await userEvent.click(await row(/^GET Products/));
    expect(await screen.findByRole('textbox', { name: 'URL' })).toHaveValue('{{baseUrl}}/Shop/Products');
    expect(await row(/^GET Products/)).toHaveAttribute('aria-selected', 'true');
    (await row(/^POST Checkout/)).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => { expect(screen.getByRole('textbox', { name: 'URL' })).toHaveValue('{{baseUrl}}/Shop/Cart/Checkout'); });
    expect(screen.getByRole('textbox', { name: 'URL' })).toHaveFocus();
  });

  it('says in the row that a request has unsaved edits', async () => {
    setup();
    await userEvent.click(await row(/^GET Products/));
    await userEvent.type(await screen.findByRole('textbox', { name: 'URL' }), '?page=2');
    expect(await row(/^GET Products, unsaved edits/)).toBeInTheDocument();
  });

  it('filters by method, name and address, and offers to clear a filter without a match', async () => {
    setup();
    const filter = await within(pane()).findByRole('searchbox', { name: 'Filter requests' });
    await userEvent.type(filter, 'check');
    expect(within(pane()).getAllByRole('treeitem').map((item) => item.getAttribute('aria-label'))).toEqual(['Shop, 1 request', 'Cart, 1 request', 'POST Checkout']);
    expect(within(pane()).getByRole('status')).toHaveTextContent('1 of 2 requests');
    await userEvent.type(filter, 'zzz');
    expect(within(pane()).getByText('No request matches')).toBeInTheDocument();
    await userEvent.click(within(pane()).getByRole('button', { name: 'Clear the filter' }));
    expect(filter).toHaveFocus();
    expect(await row(/^GET Products/)).toBeInTheDocument();
  });

  it('runs a folder and copies a request from the menu of its row, also with the keyboard', async () => {
    const { bodies } = setup();
    (await row(/^Cart/)).focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await userEvent.click(within(await screen.findByRole('menu', { name: 'Actions for Cart' })).getByRole('menuitem', { name: 'Run' }));
    await waitFor(() => { expect(bodies('POST', '/runner/run')).toEqual([{ collection: 'Shop/Cart', environment: 'Local' }]); });
    fireEvent.contextMenu(await row(/^GET Products/));
    await userEvent.click(within(await screen.findByRole('menu', { name: 'Actions for Products' })).getByRole('menuitem', { name: 'Duplicate' }));
    await waitFor(() => { expect(bodies('POST', '/runner/duplicate')).toEqual([{ from: 'Shop/Products' }]); });
  });

  it('shows a viewer every request, and nothing that changes one', async () => {
    setup('viewer');
    const cart = await row(/^Cart/);
    expect(within(pane()).queryByRole('button', { name: 'New request' })).toBeNull();
    expect(await row(/^GET Products/)).not.toHaveAttribute('draggable', 'true');
    fireEvent.contextMenu(cart);
    expect(within(await screen.findByRole('menu', { name: 'Actions for Cart' })).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Open the folder', 'Reveal folder']);
  });

  it('opens History from the foot of the list', async () => {
    setup();
    await userEvent.click(within(pane()).getByRole('button', { name: 'History' }));
    expect(screen.getByRole('region', { name: 'History' })).toBeInTheDocument();
    await userEvent.click(within(pane()).getByRole('button', { name: 'New request' }));
    expect(await screen.findByRole('textbox', { name: 'URL' })).toBeInTheDocument();
  });
});

describe('T17.W6: Collections and Environments at the top of the list', () => {
  const environmentsShown = async () => {
    await userEvent.click(within(pane()).getByRole('radio', { name: 'Environments' }));
    return within(within(pane()).getByRole('navigation', { name: 'Environment list' }));
  };

  it('lists the environments, says which one is active, and opens one', async () => {
    setup();
    await row(/^Shop/);
    const list = await environmentsShown();
    expect(list.getAllByRole('button').map((button) => button.textContent)).toEqual(['LocalActive', 'Staging']);
    await userEvent.click(list.getByRole('button', { name: /Staging/ }));
    expect(await screen.findByRole('heading', { name: 'Staging' })).toBeInTheDocument();
    expect(list.getByRole('button', { name: /Staging/ })).toHaveAttribute('aria-current', 'true');
  });

  it('asks before an environment with unsaved edits is left for a request', async () => {
    setup();
    await row(/^Shop/);
    await userEvent.click((await environmentsShown()).getByRole('button', { name: /Staging/ }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Value of baseUrl' }), '/v2');
    await userEvent.click(within(pane()).getByRole('radio', { name: 'Collections' }));
    await userEvent.click(await row(/^GET Products/));
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard your edits?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep' }));
    expect(screen.getByRole('textbox', { name: 'Value of baseUrl' })).toHaveValue('https://staging.example.com/v2');
    await userEvent.click(await row(/^GET Products/));
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Discard your edits?' })).getByRole('button', { name: 'Discard' }));
    expect(await screen.findByRole('textbox', { name: 'URL' })).toBeInTheDocument();
  });
});

describe('T17.W6: Requests in a narrow window', () => {
  it('W6-AC-2: has a button with the name of the list, which opens it over the page', async () => {
    narrow();
    setup();
    const button = screen.getByRole('button', { name: 'Saved requests' });
    expect(button).toHaveTextContent('Saved requests');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('complementary', { name: 'Saved requests' })).toBeNull();
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(await row(/^GET Products/));
    expect(await screen.findByRole('textbox', { name: 'URL' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Saved requests' })).toBeNull();
  });

  it('keeps the filter and the folded folders while the list is closed', async () => {
    narrow();
    setup();
    const button = screen.getByRole('button', { name: 'Saved requests' });
    await userEvent.click(button);
    (await row(/^Shop/)).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(within(pane()).queryByRole('treeitem', { name: /Products/ })).toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveFocus();
    await userEvent.click(button);
    expect(await row(/^Shop/)).toHaveAttribute('aria-expanded', 'false');
  });

  it('W6-AC-2: keeps the button on the page of a folder, of an environment and of History', async () => {
    narrow();
    setup();
    const button = () => screen.getByRole('button', { name: 'Saved requests' });
    await userEvent.click(button());
    await userEvent.click(await row(/^Cart/));
    expect(screen.getByRole('region', { name: 'Folder Shop/Cart' })).toBeInTheDocument();
    await userEvent.click(button());
    await userEvent.click(within(pane()).getByRole('radio', { name: 'Environments' }));
    await userEvent.click(within(pane()).getByRole('button', { name: /Staging/ }));
    expect(screen.getByRole('heading', { name: 'Staging' })).toBeInTheDocument();
    await userEvent.click(button());
    await userEvent.click(within(pane()).getByRole('radio', { name: 'Collections' }));
    await userEvent.click(within(pane()).getByRole('button', { name: 'History' }));
    expect(screen.getByRole('region', { name: 'History' })).toBeInTheDocument();
    expect(button()).toBeInTheDocument();
  });
});
