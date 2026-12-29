import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Role } from '../api/team';
import type { EndpointDef } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { renderWithApi, RUNNING } from '../test/fakeApi';
import { routeEngine } from '../test/routeEngine';
import { MocksScreen } from './MocksScreen';

const checkout: EndpointDef = { id: 'checkout', type: 'static', method: 'GET', path: '/checkout', status: 201, body: { ok: true }, scenarios: { declined: { status: 402 }, late: { delayMs: 9 } } };

/** `slow` makes every reply take a while, as over a network. */
function setup(route: Partial<EndpointDef> = {}, role: Role = 'owner', slow = false) {
  const engine = routeEngine({ name: 'shop', endpoints: [{ ...checkout, ...route } as EndpointDef] });
  const { admin } = engine.api;
  if (slow) engine.api.admin = async (...request) => { await new Promise((done) => { setTimeout(done, 25); }); return admin(...request); };
  renderWithApi(
    <RoleProvider role={role}>
      <ToastProvider label="Notices" dismissLabel="Dismiss">
        <MocksScreen backend={RUNNING} />
      </ToastProvider>
    </RoleProvider>,
    engine.api,
  );
  return engine;
}
const group = () => screen.findByRole('radiogroup', { name: 'Active response' });
const button = async (name: string) => within(await group()).findByRole('radio', { name });
/** Several messages can show at once, and each has its own Undo. */
const undo = async (message: RegExp) => {
  const toast = await waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('.md-toast')].find((item) => message.test(item.textContent));
    if (found === undefined) throw new Error(`No message matches ${String(message)}.`);
    return found;
  });
  fireEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
};

describe('W3c: the active response', () => {
  it('has one button per response, with its status and name', async () => {
    setup();
    await button('201 Normal');
    expect(within(await group()).getAllByRole('radio').map((item) => item.getAttribute('aria-label') ?? (item.closest('label') as HTMLElement).textContent)).toEqual([
      '201 Normal', '402 declined', '201 late', '404 Not found', '429 Rate limited', '500 Server error',
    ]);
    expect(await button('201 Normal')).toBeChecked();
  });

  it('T17.S3: changes at once what the app gets, says so, and Undo puts the one before back', async () => {
    const engine = setup();
    fireEvent.click(await button('402 declined'));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'declined' }); });
    fireEvent.click(await button('500 Server error'));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'serverError' }); });
    expect(await screen.findByText('Your app gets Server error for every request.')).toBeInTheDocument();
    // One message at a time: an older Undo would put back something older.
    await waitFor(() => { expect(document.querySelectorAll('.md-toast')).toHaveLength(1); });
    await undo(/GET \/checkout: your app gets Server error\./);
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'declined' }); });
    expect(engine.puts).toEqual([]);
  });

  it('goes from one response to the next with the arrow keys, while the choice before is still saved', async () => {
    const engine = setup({}, 'owner', true);
    (await button('201 Normal')).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(await button('500 Server error')).toHaveFocus();
    expect(await button('500 Server error')).toBeChecked();
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'serverError' }); });
    expect(await screen.findByText('Your app gets Server error for every request.')).toBeInTheDocument();
  });

  it('W9: says that a choice is being saved until it is, and does not say that the app gets it', async () => {
    const engine = setup({}, 'owner', true);
    fireEvent.click(await button('500 Server error'));
    expect(await button('500 Server error')).toBeChecked();
    expect(screen.getByText('Saving Server error…')).toBeInTheDocument();
    expect(engine.active).toEqual({});
    expect(await screen.findByText('Your app gets Server error for every request.')).toBeInTheDocument();
    expect(engine.active).toEqual({ checkout: 'serverError' });
  });

  it('W9: a Send right after a choice waits for it, so it gets the chosen response', async () => {
    const engine = setup({}, 'owner', true);
    fireEvent.click(await button('500 Server error'));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('500 Internal Server Error')).toBeInTheDocument();
    expect(engine.log.map(({ status }) => status)).toEqual([500]);
  });

  it('W9: a Send right after a choice that cannot be saved sends nothing, and says why', async () => {
    const engine = setup({}, 'owner', true);
    const { admin } = engine.api;
    engine.api.admin = (...request) => (request[1].method === 'PUT' ? Promise.reject(new Error('The disk is full.')) : admin(...request));
    fireEvent.click(await button('500 Server error'));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findAllByText(/Nothing was sent, because the response you chose could not be saved\./)).not.toHaveLength(0);
    expect(await button('201 Normal')).toBeChecked();
    expect(engine.log).toEqual([]);
  });

  it('keeps the keyboard where it is after Fail once and after another way to choose', async () => {
    const engine = setup({}, 'owner', true);
    const menu = await screen.findByRole('button', { name: 'New response' });
    menu.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'failOnce' }); });
    expect(menu).toHaveFocus();
    const way = screen.getByRole('combobox', { name: 'When Normal is active' });
    way.focus();
    await userEvent.selectOptions(way, 'sequential');
    expect(way).toBeEnabled();
    expect(way).toHaveFocus();
  });

  it('keeps In turn when Fail once comes right after it', async () => {
    const engine = setup({}, 'owner', true);
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'When Normal is active' }), 'sequential');
    await userEvent.click(screen.getByRole('button', { name: 'New response' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /^Fail once/ }));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'failOnce' }); });
    expect(engine.route('checkout')).toHaveProperty('rotation', 'sequential');
  });

  it('goes through the responses in turn, and Normal is one click back', async () => {
    const engine = setup();
    const choice = await screen.findByRole('combobox', { name: 'When Normal is active' });
    expect(within(choice).getAllByRole('option').map((item) => item.textContent)).toEqual([
      'Matching: the first response whose conditions fit, else Normal', 'In turn: one after the other, then the first again', 'Random: any one of them each time',
    ]);
    fireEvent.click(await button('500 Server error'));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'serverError' }); });
    await userEvent.selectOptions(choice, 'sequential');
    // It has to have an effect at once, so the chosen response goes away too.
    await waitFor(() => { expect(engine.route('checkout')).toMatchObject({ rotation: 'sequential' }); });
    await waitFor(() => { expect(engine.active).toEqual({}); });
    expect(await button('In turn')).toBeChecked();
    expect(screen.getByText('Each request gets the next response: declined, late, then the first again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start again' }));
    fireEvent.click(await button('201 Normal'));
    await waitFor(() => { expect(engine.route('checkout')).toEqual(checkout); });
    await undo(/your app gets Normal\./);
    await waitFor(() => { expect(engine.route('checkout')).toEqual({ ...checkout, rotation: 'sequential' }); });
  });

  it('Undo of a choice keeps what was changed in the file since', async () => {
    const engine = setup();
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'When Normal is active' }), 'random');
    await waitFor(() => { expect(engine.route('checkout')).toMatchObject({ rotation: 'random' }); });
    engine.changeOnDisk('checkout', (route) => ({ ...route, summary: 'From an editor' }));
    await undo(/at random/);
    await waitFor(() => { expect(engine.route('checkout')).toEqual({ ...checkout, summary: 'From an editor' }); });
  });

  it('makes the route fail once in two clicks, then the app gets Normal again', async () => {
    const engine = setup();
    fireEvent.click(await screen.findByRole('button', { name: 'New response' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Fail once · 500, then Normal' }));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'failOnce' }); });
    expect(await screen.findByText('Your app gets Fail once for the next request, then Normal.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('500 Internal Server Error')).toBeInTheDocument();
    // The engine still names Fail once, and any change of the file would start it again. So the app lets it go.
    await waitFor(() => { expect(engine.active).toEqual({}); });
    expect(await screen.findByText(/Fail once was sent\. .*Normal again/)).toBeInTheDocument();
    await waitFor(async () => { expect(await button('201 Normal')).toBeChecked(); });
    expect(await button('500 Fail once')).toBeInTheDocument();
    expect(engine.request('GET', '/checkout')).toBe(201);
  });

  it('does not let go a response that somebody chose in the meantime', async () => {
    const engine = setup();
    fireEvent.click(await screen.findByRole('button', { name: 'New response' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Fail once · 500, then Normal' }));
    await screen.findByText('Your app gets Fail once for the next request, then Normal.');
    engine.request('GET', '/checkout');
    engine.pick('checkout', 'declined');
    await screen.findByText('Your app gets declined for every request.', undefined, { timeout: 6000 });
    expect(engine.active).toEqual({ checkout: 'declined' });
  }, 10_000);

  it('T17.S3: shows a viewer the active response without a way to change it', async () => {
    setup({}, 'viewer');
    expect(await button('500 Server error')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'New response' })).not.toBeInTheDocument();
  });

  it('gives a new route the choices without a list to go through', async () => {
    setup({ scenarios: {} });
    await button('201 Normal');
    expect(screen.queryByRole('combobox', { name: 'When Normal is active' })).not.toBeInTheDocument();
  });
});

it('S4: chooses by number outside fields only', async () => {
  const engine = setup();
  await group();
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Method' }), { key: '2' });
  expect(engine.active).toEqual({});
  fireEvent.keyDown(document.body, { key: '2' });
  await waitFor(() => expect(engine.active.checkout).toBe('declined'));
});
