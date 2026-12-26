import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Definition } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, reply, renderWithApi, RUNNING } from '../test/fakeApi';
import { MocksScreen } from './MocksScreen';

const definition: Definition = {
  name: 'shop',
  endpoints: [{ id: 'post.auth.login', type: 'auth', method: 'POST', path: '/auth/login', action: 'login' }],
};
const rules = {
  source: 'builtin',
  body: { type: 'object', properties: { username: { type: 'string' }, password: { type: 'string' } }, required: ['username', 'password'] },
  bodyRequired: true,
  example: { username: 'emilys', password: 'emilyspass' },
};

function setup(answer: unknown = rules) {
  const api = makeApi({
    admin: adminRoutes({
      'GET /definition': () => definition,
      'GET /scenarios': () => ({ active: {}, endpoints: [] }),
      'GET /stats': () => ({}),
      'GET /requests': () => [],
      'GET /users': () => ({ users: [], total: 0, skip: 0, limit: 100 }),
      'GET /endpoints/:id/request': () => answer,
    }),
    tryIt: vi.fn(() => Promise.resolve(reply({ accessToken: 't' }, 200))),
  });
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role="owner">
        <MocksScreen backend={RUNNING} />
      </RoleProvider>
    </ToastProvider>,
    api,
  );
  return api;
}

describe('built-in route bodies (T17.M8)', () => {
  it('AC-M8: the Request tab lists the login body rules and the example', async () => {
    setup();
    await userEvent.click(await screen.findByRole('tab', { name: 'Rules' }));
    const fields = await screen.findByRole('table', { name: 'Body fields' });
    expect(within(fields).getByText('username')).toBeInTheDocument();
    expect(within(fields).getByText('password')).toBeInTheDocument();
    expect(within(fields).getByRole('switch', { name: 'username required' })).toBeChecked();
    expect(await screen.findByText('Built-in rules of this route. A body is required.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Example body' })).toHaveValue(JSON.stringify(rules.example, null, 2));
  });

  it('AC-M8: the call starts with the example body, and Send sends it', async () => {
    const api = setup();
    await userEvent.click(await screen.findByRole('tab', { name: 'Body' }));
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Request body' })).toHaveValue(JSON.stringify(rules.example, null, 2));
    });
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => {
      expect(api.tryIt).toHaveBeenCalled();
    });
    expect(vi.mocked(api.tryIt).mock.calls[0]?.[1].body).toBe(JSON.stringify(rules.example, null, 2));
  });

  it('AC-M8: a route without built-in rules keeps "No body rules"', async () => {
    setup({ source: 'none' });
    await userEvent.click(await screen.findByRole('tab', { name: 'Rules' }));
    expect(await screen.findByText('No body rules: anything is accepted.')).toBeInTheDocument();
  });
});
