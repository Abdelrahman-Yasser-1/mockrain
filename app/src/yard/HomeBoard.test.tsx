import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { ToastProvider } from '../components/Toast';
import { renderWithApi, RUNNING } from '../test/fakeApi';
import { routeEngine } from '../test/routeEngine';
import { HomeBoard } from './HomeBoard';

function setup(count = 1, canWrite = true) {
  const engine = routeEngine({
    name: 'Shop',
    endpoints: Array.from({ length: count }, (_, i) => ({
      id: String(i),
      method: 'GET' as const,
      path: '/products/' + String(i),
      type: 'static' as const,
      body: {},
    })),
  });
  const open = vi.fn();
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <HomeBoard
        backend={RUNNING.path}
        canWrite={canWrite}
        open={open}
        inspect={vi.fn()}
        traffic={vi.fn()}
      />
    </ToastProvider>,
    engine.api,
  );
  return { engine, open };
}
it('S3: changes an answer in two clicks and can undo it', async () => {
  const { engine } = setup();
  await userEvent.click(await screen.findByRole('button', { name: /Change GET/ }));
  await userEvent.click(screen.getByRole('menuitem', { name: /500 Server error/ }));
  await waitFor(() => expect(engine.active['0']).toBe('serverError'));
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(engine.active).toEqual({}));
});
it('S3: filters 300 routes and opens the match as a viewer', async () => {
  const { open } = setup(300, false);
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Find a route' }), '299');
  await userEvent.click(await screen.findByRole('button', { name: 'GET /products/299' }));
  expect(open).toHaveBeenCalledWith('299');
  expect(screen.queryByRole('button', { name: /Change GET/ })).toBeNull();
});
it('S3: shows the empty route list', async () => {
  setup(0);
  expect(await screen.findByText('Nothing is mocked yet')).toBeInTheDocument();
});
it('S3: Enter and a number select the error without opening the route', async () => {
  const { engine, open } = setup();
  (await screen.findByRole('button', { name: /Change GET/ })).focus();
  await userEvent.keyboard('{Enter}4');
  await waitFor(() => expect(engine.active['0']).toBe('serverError'));
  expect(open).not.toHaveBeenCalled();
});
