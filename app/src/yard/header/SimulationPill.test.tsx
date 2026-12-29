import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { HttpRequest } from '../../api/types';
import { ToastProvider } from '../../components';
import { adminRoutes, makeApi, renderWithApi, RUNNING } from '../../test/fakeApi';
import { barButton, openPlace } from '../../test/window';
import { saveSignalState, signalReducer, initialSignalState } from '../signalStore';
import { Window } from '../Window';
import { SimulationPill } from './SimulationPill';

function settings(initial: { network: Record<string, unknown>; faults: Record<string, unknown> }) {
  const state = { ...initial };
  const puts: HttpRequest[] = [];
  const admin = adminRoutes({
    'GET /settings/network': () => state.network,
    'GET /settings/faults': () => state.faults,
    'PUT /settings/network': (request) => (puts.push(request), (state.network = JSON.parse(request.body ?? '{}') as Record<string, unknown>)),
    'PUT /settings/faults': (request) => (puts.push(request), (state.faults = JSON.parse(request.body ?? '{}') as Record<string, unknown>)),
    'GET /definition': () => ({ name: 'shop', ...state.network, ...state.faults, endpoints: [] }),
    'GET /stats': () => ({}),
  });
  return { admin, puts };
}
const SIMULATED = { network: { network: { preset: '3g-slow' }, testMode: true }, faults: { faults: { failureRate: 0.05 }, cors: { origins: '*' } } };
const body = (request: HttpRequest | undefined) => JSON.parse(request?.body ?? '{}') as unknown;

const pill = () => screen.findByRole('button', { name: /^Simulating/ });
function open(admin: ReturnType<typeof adminRoutes>, canManage = true) {
  const onOpen = vi.fn();
  const view = renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <button id="yard-state">State</button>
      <SimulationPill backend={RUNNING} canManage={canManage} onOpen={onOpen} />
    </ToastProvider>,
    makeApi({ admin }),
  );
  return { ...view, onOpen };
}

describe('the simulation pill (T17.D4, S3 and X5, in the header since T17.W2)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('W2: names one simulation, and counts several with each of them in its name', async () => {
    const one = open(settings({ network: { latency: { default: { fixedMs: 1500 } } }, faults: {} }).admin);
    expect(await pill()).toHaveAccessibleName('Simulating: 1500 ms delay');
    expect(await pill()).toHaveTextContent('1500 ms');
    one.unmount();
    open(settings(SIMULATED).admin);
    expect(await pill()).toHaveAccessibleName('Simulating 2 things: Slow 3G · 5% server errors (500)');
    expect(await pill()).toHaveTextContent('Slow 3G, 5% fail');
  });

  it('AC-D4-14: says what is simulated, and Back to normal keeps test mode and CORS, with Undo', async () => {
    const { admin, puts } = settings(SIMULATED);
    open(admin);
    await userEvent.click(await pill());
    const panel = screen.getByRole('dialog', { name: 'Simulation' });
    expect(within(panel).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Slow 3G', '5% server errors (500)']);
    expect(panel).toHaveTextContent('Test mode is on, so a request gets these only when it asks for them.');
    await userEvent.click(within(panel).getByRole('button', { name: 'Back to normal' }));
    // Closing the panel returns focus to the state control.
    expect(screen.getByRole('button', { name: 'State' })).toHaveFocus();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /^Simulating/ })).toBeNull();
    });
    expect(puts.map((request) => [request.path, body(request)])).toEqual([
      ['/settings/network', { testMode: true }],
      ['/settings/faults', { cors: { origins: '*' } }],
    ]);
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(await pill()).toHaveAccessibleName(/Slow 3G/);
    expect(body(puts[3])).toEqual(SIMULATED.faults);
  });

  it('W2: a second press on the pill, or Escape, closes its panel', async () => {
    open(settings(SIMULATED).admin);
    await userEvent.click(await pill());
    await userEvent.click(await pill());
    expect(screen.queryByRole('dialog', { name: 'Simulation' })).toBeNull();
    await userEvent.click(await pill());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Simulation' })).toBeNull();
    expect(await pill()).toHaveFocus();
  });

  it('AC-D4-14: shows Normal when nothing is simulated, and no Back to normal below admin', async () => {
    const quiet = settings({ network: { testMode: true }, faults: {} });
    const { unmount } = open(quiet.admin);
    await waitFor(() => {
      expect(quiet.admin).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByRole('button', { name: /^Simulating/ })).toBeNull();
    unmount();
    const { onOpen } = open(settings({ network: {}, faults: { faults: { offline: true } } }).admin, false);
    await userEvent.click(await pill());
    const panel = screen.getByRole('dialog', { name: 'Simulation' });
    expect(panel).toHaveTextContent('Every request from your app is affected.');
    expect(within(panel).queryByRole('button', { name: 'Back to normal' })).toBeNull();
    await userEvent.click(within(panel).getByRole('button', { name: 'Open Simulate' }));
    expect(onOpen).toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Simulation' })).toBeNull();
  });

  it('AC-D4-14: shows on every place of the backend, and Open Simulate opens the Simulate place (T17.S5)', async () => {
    const { admin } = settings(SIMULATED);
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place: 'traffic' }));
    renderWithApi(<Window />, makeApi({ admin, listBackends: () => Promise.resolve([RUNNING]) }));
    await userEvent.click(await pill());
    await userEvent.click(screen.getByRole('button', { name: 'Open Simulate' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Simulate' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Settings sections' })).toBeNull();
    expect(barButton('Simulate')).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('button', { name: 'Turn everything off' })).toBeInTheDocument();
    expect(await pill()).toBeInTheDocument();
    // Settings no longer lists Simulate, since the bar has it.
    await openPlace('Settings');
    const sections = await screen.findByRole('navigation', { name: 'Settings sections' });
    expect(within(sections).queryByRole('button', { name: 'Simulate' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    await openPlace('Home');
    expect(await pill()).toBeInTheDocument();
  });

  it('S2: sets a delay directly from Normal', async () => {
    const { admin, puts } = settings({ network: {}, faults: {} });
    open(admin);
    await userEvent.click(await screen.findByRole('button', { name: 'Normal' }));
    await userEvent.click(screen.getByRole('button', { name: '1500 ms' }));
    expect(await pill()).toHaveTextContent('1500 ms');
    expect(body(puts[0])).toEqual({ latency: { default: { fixedMs: 1500 } } });
    await userEvent.click(screen.getByRole('button', { name: 'Back to normal' }));
    expect(await screen.findByRole('button', { name: 'Normal' })).toBeInTheDocument();
  });
});
