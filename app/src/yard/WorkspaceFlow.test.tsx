import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';

import { WEB_CAPABILITIES } from '../api/client';
import type { BackendStatus } from '../api/types';
import { adminRoutes, makeApi, renderWithApi, reply, RUNNING, STOPPED } from '../test/fakeApi';
import { barButton } from '../test/window';
import { keepSample } from './nextStep';
import { Window } from './Window';

beforeEach(() => { localStorage.clear(); });

const fresh: BackendStatus = { ...STOPPED, path: 'my-shop', name: 'My Shop' };
/** A web dashboard whose list changes with what the person does. */
function server(start: readonly BackendStatus[]) {
  let list = [...start];
  const set = (path: string, next: BackendStatus) => { list = list.map((item) => (item.path === path ? next : item)); return next; };
  return makeApi({
    capabilities: WEB_CAPABILITIES,
    listBackends: () => Promise.resolve(list),
    createBackend: () => { list = [...list, fresh]; return Promise.resolve(fresh); },
    startBackend: (path) => Promise.resolve(set(path, { ...RUNNING, path, name: 'My Shop' })),
    stopBackend: (path) => Promise.resolve(set(path, { ...STOPPED, path, name: 'My Shop' })),
    removeBackend: (path) => { list = list.filter((item) => item.path !== path); return Promise.resolve(); },
    admin: adminRoutes({
      'GET /definition': () => ({ name: 'My Shop', endpoints: [{ id: 'list', type: 'crud', method: 'GET', path: '/products', collection: 'products', action: 'list' }] }),
      'GET /scenarios': () => ({ active: {}, endpoints: [] }),
    }),
    tryIt: () => Promise.resolve(reply([{ id: 1 }])),
  });
}

it('W7-AC-1: after the name, three clicks make a backend, start it and show a 200', async () => {
  keepSample('my-shop'); // A folder with this name had a backend before.
  renderWithApi(<Window />, server([]));
  await userEvent.click(await screen.findByRole('button', { name: 'New backend' }));
  const dialog = screen.getByRole('dialog', { name: 'New backend' });
  await userEvent.type(within(dialog).getByLabelText('Name'), 'My Shop');

  await userEvent.click(within(dialog).getByRole('button', { name: 'Create backend' }));
  const row = await screen.findByRole('listitem', { name: 'My Shop' });
  await waitFor(() => { expect(within(row).getByRole('button', { name: 'Start' })).toHaveFocus(); });
  await userEvent.click(within(row).getByRole('button', { name: 'Start' }));
  await userEvent.click(await within(row).findByRole('button', { name: 'Send a sample request' }));
  expect(await within(row).findByText('200 OK')).toBeInTheDocument();
  expect(within(row).getByRole('button', { name: 'Connect your app to My Shop' })).toHaveFocus();
});

it('W7: the bar opens its places on the backend that was just made', async () => {
  renderWithApi(<Window />, server([STOPPED]));
  await userEvent.click(await screen.findByRole('button', { name: 'New backend' }));
  await userEvent.type(screen.getByLabelText('Name'), 'My Shop');
  await userEvent.click(screen.getByRole('button', { name: 'Create backend' }));
  await screen.findByRole('listitem', { name: 'My Shop' });
  await userEvent.click(barButton('Routes'));
  expect(await screen.findByRole('button', { name: 'Switch backend: My Shop' })).toBeInTheDocument();
});

it('W7: the focus goes to the next row when a backend is removed, and to the title after the last', async () => {
  renderWithApi(<Window />, server([STOPPED, fresh]));
  const remove = async (name: string) => {
    await userEvent.click(await screen.findByRole('button', { name: `More actions for ${name}` }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Remove from list' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove' }));
  };
  await remove('shop');
  await waitFor(() => { expect(within(screen.getByRole('listitem', { name: 'My Shop' })).getByRole('button', { name: 'Start' })).toHaveFocus(); });
  await remove('My Shop');
  await waitFor(() => { expect(screen.getByRole('heading', { level: 1, name: 'Workspace' })).toHaveFocus(); });
});

it('W7: an answer from before a stop does not come back with the next start', async () => {
  renderWithApi(<Window />, server([{ ...RUNNING, path: 'my-shop', name: 'My Shop' }]));
  const row = within(await screen.findByRole('listitem', { name: 'My Shop' }));
  await userEvent.click(row.getByRole('button', { name: 'Send a sample request' }));
  expect(await row.findByText('200 OK')).toBeInTheDocument();
  await userEvent.click(row.getByRole('button', { name: 'Stop' }));
  await userEvent.click(await row.findByRole('button', { name: 'Start' }));
  await row.findByRole('button', { name: 'Stop' });
  expect(row.queryByText('200 OK')).toBeNull();
});

it('W7: an import that could not start waits in the Workspace, and its button says so', async () => {
  const api = server([STOPPED]);
  api.startBackend = () => Promise.reject(new Error('Port 8556 is already in use.'));
  renderWithApi(<Window />, api);
  await userEvent.click(await screen.findByRole('button', { name: 'Import…' }));
  await userEvent.type(screen.getByLabelText('Name'), 'My Shop');
  await userEvent.click(screen.getByRole('button', { name: 'Create backend' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Go to the Workspace' }));
  const row = within(await screen.findByRole('listitem', { name: 'My Shop' }));
  await waitFor(() => { expect(row.getByRole('button', { name: 'Start' })).toHaveFocus(); });
});
