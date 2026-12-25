import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import type { RunnerHistoryEntry } from '../api/admin-api.gen';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, renderWithApi, type RouteHandler } from '../test/fakeApi';

import { HistoryPlace } from './HistoryPlace';

const BACKEND = '/work/shop';
const sent: RunnerHistoryEntry = {
  at: '2026-12-25T10:00:00.000Z',
  request: { method: 'POST', url: 'https://staging.example.com/v1/orders', headers: [] },
  environment: 'Staging',
  status: 201,
  totalMs: 14,
};

function setup(routes: Record<string, RouteHandler> = {}, role: 'viewer' | 'owner' = 'owner') {
  const onOpen = vi.fn();
  const api = makeApi({ admin: adminRoutes({ 'GET /runner/history': () => [sent], ...routes }) });
  renderWithApi(
    <RoleProvider role={role}>
      <HistoryPlace backend={BACKEND} onOpen={onOpen} />
    </RoleProvider>,
    api,
  );
  return { api, onOpen };
}

it('W2: History lists what was sent, and opens or saves a row in Requests', async () => {
  const { onOpen } = setup();
  const history = await screen.findByRole('region', { name: 'History' });
  expect(within(history).getByText('1 of 200 kept · newest first')).toBeInTheDocument();
  expect(within(history).queryByRole('button', { name: 'Close' })).toBeNull();
  await userEvent.click(within(history).getByRole('button', { name: 'Restore into editor' }));
  expect(onOpen).toHaveBeenLastCalledWith({ backend: BACKEND, entry: sent, save: false });
  await userEvent.click(within(history).getByRole('button', { name: 'Save as request' }));
  expect(onOpen).toHaveBeenLastCalledWith({ backend: BACKEND, entry: sent, save: true });
});

it('W2: History copies a row as cURL and clears the list after asking', async () => {
  let kept = [sent];
  setup({
    'GET /runner/history': () => kept,
    'POST /runner/code': () => ({ code: 'curl -X POST', warnings: [] }),
    'DELETE /runner/history': () => {
      kept = [];
      return { ok: true };
    },
  });
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  await userEvent.click(await screen.findByRole('button', { name: 'Copy as cURL' }));
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith('curl -X POST');
  });
  await userEvent.click(screen.getByRole('button', { name: 'Clear history…' }));
  await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Clear history?' })).getByRole('button', { name: 'Clear history' }));
  expect(await screen.findByText('Nothing sent yet. Each send adds a row here.')).toBeInTheDocument();
});

it('W2: History says what went wrong when it cannot be read', async () => {
  setup({
    'GET /runner/history': () => {
      throw new Error('The engine did not answer.');
    },
  });
  expect(await screen.findByText('The engine did not answer.')).toBeInTheDocument();
});
