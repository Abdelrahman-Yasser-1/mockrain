import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppUser, HttpRequest } from '../api/types';
import { ToastProvider } from '../components';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, renderWithApi, reply, type RouteHandler } from '../test/fakeApi';
import { UsersScreen } from './UsersScreen';

const TOKEN = 'test.access.token.for.emily';
const emily: AppUser = { id: 1, username: 'emilys', email: 'emily@acme.test', firstName: 'Emily', lastName: 'Johnson', disabled: false, hasPassword: true, createdAt: '2026-11-18T12:00:00Z' };
const dana: AppUser = { ...emily, id: 2, username: 'dana', email: '', firstName: 'Dana', lastName: '', disabled: true };
const omar: AppUser = { ...emily, id: 3, username: 'omar', email: 'omar@acme.test', firstName: '', lastName: '' };

function setup(options: { role?: 'viewer' | 'owner'; routes?: Record<string, RouteHandler> } = {}) {
  const seen: HttpRequest[] = [];
  const log = (answer: unknown) => (request: HttpRequest) => (seen.push(request), answer);
  const soon = new Date(Date.now() + 52 * 60_000 + 20_000).toISOString();
  const api = makeApi({
    admin: adminRoutes({
      'GET /users': (request) => (seen.push(request), { users: [emily, dana, omar], total: 3, skip: 0, limit: 100 }),
      'GET /sessions': () => ({ sessions: [{ id: 7, userId: 1, username: 'emilys', family: 'f', createdAt: new Date().toISOString(), expiresAt: soon }] }),
      'POST /users': log({ ...omar, id: 9, username: 'sara' }),
      'POST /users/:id/token': log({ accessToken: TOKEN, expiresInMins: 60 }),
      'POST /users/:id/password': log({ ok: true, revoked: 1 }),
      'POST /users/:id/revoke': log({ ok: true, revoked: 2 }),
      'POST /users/:id/disable': log({ ok: true, disabled: true, revoked: 1 }),
      'POST /users/:id/enable': log({ ok: true, disabled: false, revoked: 0 }),
      'DELETE /users/:id': log({ ok: true }),
      'DELETE /sessions/:id': log({ ok: true }),
      ...options.routes,
    }),
  });
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role={options.role ?? 'owner'}>
        <UsersScreen backend="/work/shop" />
      </RoleProvider>
    </ToastProvider>,
    api,
  );
  const writes = () => seen.filter((request) => request.method !== 'GET');
  return { seen, writes };
}
const body = (request: HttpRequest | undefined): unknown => JSON.parse(request?.body ?? '{}');
const row = async (name: string) => (await screen.findByRole('cell', { name })).closest('[role="row"]') as HTMLElement;
/** Opens the row of a user and gives its actions. A row that is open already stays open. */
async function actionsOf(name: string) {
  const open = await screen.findByRole('button', { name });
  if (open.getAttribute('aria-expanded') !== 'true') await userEvent.click(open);
  return within(await screen.findByRole('region', { name: `User ${name}` })).getByRole('group', { name: `Actions for ${name}` });
}

beforeEach(() => {
  localStorage.clear();
});

describe('Users and tokens (T17.D2, design D5)', () => {
  it('AC-D2-42: lists the app users beside the sessions signed in now, under a header that counts both', async () => {
    setup();
    expect(screen.getByRole('heading', { level: 2, name: 'Users and tokens' })).toBeInTheDocument();
    expect(await screen.findByText('3 app users')).toBeInTheDocument();
    expect(await screen.findByText('1 signed in now')).toBeInTheDocument();
    const users = screen.getByRole('table', { name: 'App users' });
    expect(within(users).getByRole('cell', { name: 'emily@acme.test' })).toBeInTheDocument();
    expect(within(users).getByRole('cell', { name: 'Emily Johnson' })).toBeInTheDocument();
    expect(within(await row('dana')).getByText('Disabled')).toBeInTheDocument();
    expect(within(await row('omar')).getByText('Active')).toBeInTheDocument();
    const sessions = screen.getByRole('list', { name: 'Signed in now' });
    expect(within(sessions).getByText('emilys')).toBeInTheDocument();
    expect(within(sessions).getByText(/expires in 52 min$/)).toBeInTheDocument();
  });

  it('AC-D2-43: Issue token picks a user who can sign in, then shows the token once, hidden, with Show and Copy', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { writes } = setup();
    await screen.findByRole('cell', { name: 'emilys' });
    await userEvent.click(screen.getByRole('button', { name: 'Issue token' }));
    const dialog = screen.getByRole('dialog', { name: 'Issue a token' });
    const pick = within(dialog).getByRole('combobox', { name: 'Sign in as' });
    expect(within(pick).getAllByRole('option').map((option) => option.textContent)).toEqual(['emilys (emily@acme.test)', 'omar (omar@acme.test)']);
    await userEvent.selectOptions(pick, 'omar (omar@acme.test)');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Issue token' }));
    await waitFor(() => { expect(writes()).toHaveLength(1); });
    expect(writes()[0]?.path).toBe('/users/3/token');
    expect(screen.queryByRole('dialog')).toBeNull();
    const card = screen.getByRole('region', { name: 'Token issued for omar' });
    expect(within(card).getByLabelText('Token, hidden')).toHaveTextContent(`test${'•'.repeat(12)}mily`);
    expect(within(card).getByText(/^expires \d\d:\d\d · 1 hour$/)).toBeInTheDocument();
    expect(within(card).getByText(/^Shown once\./)).toBeInTheDocument();
    expect(within(await row('omar')).getByText('token issued')).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Show' }));
    expect(within(card).getByLabelText('Token')).toHaveTextContent(TOKEN);
    await userEvent.click(within(card).getByRole('button', { name: 'Copy token' }));
    expect(writeText).toHaveBeenCalledWith(TOKEN);
    expect(await within(card).findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Hide the token' }));
    expect(screen.queryByRole('region', { name: /Token issued/ })).toBeNull();
  });

  it('AC-D2-44: an open row issues a token for that user at once; a disabled user cannot get one', async () => {
    const { writes } = setup();
    await userEvent.click(within(await actionsOf('dana')).getByRole('button', { name: 'Issue token' }));
    expect(writes()).toHaveLength(0);
    expect(screen.getByText('A disabled user cannot sign in. Enable them first.')).toBeInTheDocument();
    await userEvent.click(within(await actionsOf('emilys')).getByRole('button', { name: 'Issue token' }));
    expect(await screen.findByRole('region', { name: 'Token issued for emilys' })).toBeInTheDocument();
    expect(writes().map((request) => request.path)).toEqual(['/users/1/token']);
  });

  it('AC-D2-45: Sign out on a session asks first, then ends only that session', async () => {
    const { writes } = setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out emilys, session 7' }));
    let ask = screen.getByRole('alertdialog', { name: 'Sign out this session?' });
    await userEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(writes()).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Sign out emilys, session 7' }));
    ask = screen.getByRole('alertdialog', { name: 'Sign out this session?' });
    await userEvent.click(within(ask).getByRole('button', { name: 'Sign out' }));
    await waitFor(() => { expect(writes().map((request) => `${request.method} ${request.path}`)).toEqual(['DELETE /sessions/7']); });
    expect(await screen.findByText('Signed out a session of emilys.')).toBeInTheDocument();
  });

  it('AC-D2-46: Delete, Disable and Sign out everywhere ask first; Enable does not; a stopped token card goes', async () => {
    const { writes } = setup();
    await userEvent.click(within(await actionsOf('emilys')).getByRole('button', { name: 'Issue token' }));
    expect(await screen.findByRole('region', { name: 'Token issued for emilys' })).toBeInTheDocument();

    await userEvent.click(within(await actionsOf('emilys')).getByRole('button', { name: 'Sign out everywhere…' }));
    await userEvent.click(within(screen.getByRole('alertdialog', { name: 'Sign out everywhere?' })).getByRole('button', { name: 'Sign out everywhere' }));
    expect(await screen.findByText('Signed emilys out of 2 sessions. Their tokens stopped working.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Token issued/ })).toBeNull();

    await userEvent.click(within(await actionsOf('omar')).getByRole('button', { name: 'Disable…' }));
    await userEvent.click(within(screen.getByRole('alertdialog', { name: 'Disable this user?' })).getByRole('button', { name: 'Disable user' }));
    await userEvent.click(within(await actionsOf('dana')).getByRole('button', { name: 'Enable' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await userEvent.click(within(await actionsOf('omar')).getByRole('button', { name: 'Delete…' }));
    const ask = screen.getByRole('alertdialog', { name: 'Delete this user?' });
    expect(ask).toHaveTextContent('omar and their sign-ins are deleted for good. Records that belong to them stay.');
    await userEvent.click(within(ask).getByRole('button', { name: 'Delete user' }));
    await waitFor(() => {
      expect(writes().map((request) => `${request.method} ${request.path}`)).toEqual(['POST /users/1/token', 'POST /users/1/revoke', 'POST /users/3/disable', 'POST /users/2/enable', 'DELETE /users/3']);
    });
  });

  it('AC-D2-47: Add user sends the filled fields, and Undo deletes the new user again', async () => {
    const { writes } = setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Add user' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a user' });
    await userEvent.type(within(dialog).getByLabelText('Username'), 'sara');
    await userEvent.type(within(dialog).getByLabelText('Password'), 'pw-123');
    await userEvent.type(within(dialog).getByLabelText('Email (optional)'), 'sara@acme.test');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add user' }));
    await waitFor(() => { expect(writes()).toHaveLength(1); });
    expect(body(writes()[0])).toEqual({ username: 'sara', password: 'pw-123', email: 'sara@acme.test' });
    expect(await screen.findByText('Added sara.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => { expect(writes()[1]).toMatchObject({ method: 'DELETE', path: '/users/9' }); });
  });

  it('AC-D2-48: Reset password sends the new password and says the user was signed out', async () => {
    const { writes } = setup();
    await userEvent.click(within(await actionsOf('omar')).getByRole('button', { name: 'Reset password…' }));
    const dialog = screen.getByRole('dialog', { name: 'Reset the password of omar' });
    await userEvent.type(within(dialog).getByLabelText('New password'), 'new-pass');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset password' }));
    await waitFor(() => { expect(writes()[0]).toMatchObject({ method: 'POST', path: '/users/3/password' }); });
    expect(body(writes()[0])).toEqual({ password: 'new-pass' });
    expect(await screen.findByText('Reset the password of omar and signed them out.')).toBeInTheDocument();
  });

  it('AC-D2-49: a viewer sees both lists but no Add user, Issue token, row actions or Sign out', async () => {
    setup({ role: 'viewer' });
    await userEvent.click(await screen.findByRole('button', { name: 'emilys' }));
    expect(screen.getByRole('region', { name: 'User emilys' })).toBeInTheDocument();
    fireEvent.contextMenu(screen.getByRole('button', { name: 'emilys' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Actions for emilys' })).toBeNull();
    expect(await screen.findByText(/expires in/)).toBeInTheDocument();
    for (const name of ['Add user', 'Issue token', 'Delete…', 'Sign out emilys, session 7']) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('W6: a row opens in place with the details of the user, and Escape closes it on the row', async () => {
    setup();
    const open = await screen.findByRole('button', { name: 'emilys' });
    expect(open).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(open);
    expect(open).toHaveAttribute('aria-expanded', 'true');
    const detail = screen.getByRole('region', { name: 'User emilys' });
    expect(within(detail).getByText('emily@acme.test')).toBeInTheDocument();
    expect(within(detail).getByText('Emily Johnson')).toBeInTheDocument();
    within(detail).getByRole('button', { name: 'Issue token' }).focus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'User emilys' })).toBeNull();
    expect(open).toHaveFocus();
  });

  it('W6: the menu of a row has the same actions, for a right click and for Shift+F10', async () => {
    const { writes } = setup();
    fireEvent.contextMenu(await screen.findByRole('button', { name: 'emilys' }));
    const menu = screen.getByRole('menu', { name: 'Actions for emilys' });
    expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Issue token', 'Reset password…', 'Disable…', 'Sign out everywhere…', 'Delete…']);
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Issue token' }));
    await waitFor(() => { expect(writes().map((request) => request.path)).toEqual(['/users/1/token']); });
  });

  it('W6: Enable keeps the focus on its button, and a deleted user gives it to the next row', async () => {
    let left = [emily, dana, omar];
    setup({
      routes: {
        'GET /users': () => ({ users: left, total: left.length, skip: 0, limit: 100 }),
        'POST /users/:id/enable': () => { left = [emily, { ...dana, disabled: false }, omar]; return { ok: true, disabled: false, revoked: 0 }; },
        'DELETE /users/:id': () => { left = [emily, omar]; return { ok: true }; },
      },
    });
    await userEvent.click(within(await actionsOf('dana')).getByRole('button', { name: 'Enable' }));
    expect(await within(await actionsOf('dana')).findByRole('button', { name: 'Disable…' })).toHaveFocus();
    await userEvent.click(within(await actionsOf('dana')).getByRole('button', { name: 'Delete…' }));
    await userEvent.click(within(screen.getByRole('alertdialog', { name: 'Delete this user?' })).getByRole('button', { name: 'Delete user' }));
    await waitFor(() => { expect(screen.queryByRole('button', { name: 'dana' })).toBeNull(); });
    await waitFor(() => { expect(screen.getByRole('button', { name: 'omar' })).toHaveFocus(); });
  });

  it('W6: the focus stays on the page when the last user or the last session goes', async () => {
    let left = [omar];
    let sessions = [{ id: 7, userId: 3, username: 'omar', createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3_000_000).toISOString() }];
    setup({
      routes: {
        'GET /users': () => ({ users: left, total: left.length, skip: 0, limit: 100 }),
        'GET /sessions': () => ({ sessions }),
        'DELETE /users/:id': () => { left = []; return { ok: true }; },
        'DELETE /sessions/:id': () => { sessions = []; return { ok: true }; },
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out omar, session 7' }));
    await userEvent.click(within(screen.getByRole('alertdialog', { name: 'Sign out this session?' })).getByRole('button', { name: 'Sign out' }));
    await waitFor(() => { expect(screen.getByRole('heading', { name: 'Signed in now' })).toHaveFocus(); });
    await userEvent.click(within(await actionsOf('omar')).getByRole('button', { name: 'Delete…' }));
    await userEvent.click(within(screen.getByRole('alertdialog', { name: 'Delete this user?' })).getByRole('button', { name: 'Delete user' }));
    await waitFor(() => { expect(screen.getByRole('heading', { name: 'Users and tokens' })).toHaveFocus(); });
  });

  it('AC-D2-50: the search asks the engine, and a token the engine refuses says why', async () => {
    const { seen } = setup({ routes: { 'POST /users/:id/token': () => reply({ detail: 'This user is disabled.' }, 403) } });
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Search app users' }), 'om');
    await waitFor(() => { expect(seen.some((request) => request.path === '/users?limit=100&q=om')).toBe(true); });
    await userEvent.click(within(await actionsOf('emilys')).getByRole('button', { name: 'Issue token' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No token was issued for emilys: This user is disabled.');
  });
});
