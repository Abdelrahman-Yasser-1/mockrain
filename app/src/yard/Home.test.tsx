import { cleanup, fireEvent, screen, within, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WEB_CAPABILITIES } from '../api/client';
import { revealTitle } from '../commands/registry';
import { markDemo } from '../guide/demo';
import { adminRoutes, makeApi, renderWithApi, reply, RUNNING, STOPPED } from '../test/fakeApi';
import { Home, homeNudge } from './Home';
const props = () => ({
  onOpen: vi.fn(),
  onConnect: vi.fn(),
  onCreate: vi.fn(),
  onOpenFolder: vi.fn(),
  onForget: vi.fn(),
  onShowMe: vi.fn(),
  onGuide: vi.fn(),
  onImport: vi.fn(),
  canCreate: true,
  canManage: () => true,
});
const openMenu = async () => {
  const card = await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(within(card).getByRole('button', { name: 'More actions for shop' }));
  return screen.getByRole('menu', { name: 'shop' });
};
it('W2-AC-4: a card\'s menu holds what the Backends list had, and says why an entry waits', async () => {
  const callbacks = { ...props(), onShare: vi.fn() };
  renderWithApi(<Home {...callbacks} />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  const menu = await openMenu();
  expect(within(menu).getAllByRole('menuitem').map((item) => item.getAttribute('aria-label'))).toEqual([
    'Connect your app', 'Traffic', 'Settings', 'Restart', 'Share a link…', 'Copy base URL', revealTitle(), 'Copy folder path, /work/shop', 'Export backend archive (.zip)', 'Remove from list',
  ]);
  for (const name of ['Restart', 'Share a link…', 'Copy base URL']) {
    expect(within(menu).getByRole('menuitem', { name })).toHaveAccessibleDescription('Start the backend first');
  }
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Share a link…' }));
  expect(callbacks.onShare).not.toHaveBeenCalled();
});
it('W2-AC-4: a running card restarts, shares and copies its address from the menu', async () => {
  const callbacks = { ...props(), onShare: vi.fn() };
  const api = makeApi({ listBackends: () => Promise.resolve([RUNNING]) });
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  renderWithApi(<Home {...callbacks} />, api);
  fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Restart' }));
  await waitFor(() => { expect(api.startBackend).toHaveBeenCalledWith(RUNNING.path, null); });
  expect(api.stopBackend).toHaveBeenCalledWith(RUNNING.path);
  fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Share a link…' }));
  expect(callbacks.onShare).toHaveBeenCalledWith(expect.objectContaining({ path: RUNNING.path }));
  fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Copy base URL' }));
  await waitFor(() => { expect(writeText).toHaveBeenCalledWith('https://localhost:8556'); });
});
it('W2: the Workspace makes, opens and imports a backend from the top of its page', async () => {
  const callbacks = props();
  renderWithApi(<Home {...callbacks} />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(screen.getByRole('button', { name: 'New backend' }));
  expect(callbacks.onCreate).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Open folder' }));
  expect(callbacks.onOpenFolder).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Import…' }));
  expect(callbacks.onImport).toHaveBeenCalledOnce();
});
it('W2: someone who may not make a backend sees no New backend, Open folder or Import', async () => {
  renderWithApi(<Home {...props()} canCreate={false} />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  await screen.findByRole('listitem', { name: 'shop' });
  for (const name of ['New backend', 'Open folder', 'Import…']) expect(screen.queryByRole('button', { name })).toBeNull();
});
it('AC-1 shows one row per backend with its port and runs Start (A1)', async () => {
  const callbacks = props();
  const api = makeApi({ listBackends: () => Promise.resolve([STOPPED]) });
  renderWithApi(<Home {...callbacks} />, api);
  const card = await screen.findByRole('listitem', { name: 'shop' });
  expect(within(card).getByRole('heading', { level: 2, name: 'shop' })).toBeInTheDocument();
  expect(within(card).getByText(':8556')).toBeInTheDocument();
  expect(screen.getByText('1 backend · 0 running · 1 stopped')).toBeInTheDocument();
  fireEvent.click(within(card).getByRole('button', { name: 'Open shop' }));
  expect(callbacks.onOpen).toHaveBeenCalledWith(STOPPED.path);
  fireEvent.click(within(card).getByRole('button', { name: 'Start' }));
  await waitFor(() => {
    expect(api.startBackend).toHaveBeenCalledWith(STOPPED.path, null);
  });
  fireEvent.click(within(card).getByRole('button', { name: 'More actions for shop' }));
  fireEvent.click(screen.getByRole('menuitem', { name: revealTitle() }));
  expect(api.reveal).toHaveBeenCalledWith(STOPPED.path, 'folder');
  fireEvent.click(within(card).getByRole('button', { name: 'More actions for shop' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Remove from list' }));
  expect(callbacks.onForget).toHaveBeenCalledWith(STOPPED);
});
it('AC-2 opens Traffic and Settings from the card menu and offers Stop for running backends', async () => {
  const callbacks = props();
  const api = makeApi({ listBackends: () => Promise.resolve([RUNNING]) });
  renderWithApi(<Home {...callbacks} />, api);
  const card = await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(within(card).getByRole('button', { name: 'More actions for shop' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Traffic' }));
  expect(callbacks.onOpen).toHaveBeenLastCalledWith(RUNNING.path, 'traffic');
  fireEvent.click(within(card).getByRole('button', { name: 'More actions for shop' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Settings' }));
  expect(callbacks.onOpen).toHaveBeenLastCalledWith(RUNNING.path, 'settings');
  fireEvent.click(within(card).getByRole('button', { name: 'Stop' }));
  await waitFor(() => {
    expect(api.stopBackend).toHaveBeenCalledWith(RUNNING.path);
  });
});
it('AC-6 leaves Settings and Start off a card the person cannot manage', async () => {
  renderWithApi(
    <Home {...props()} canManage={() => false} />,
    makeApi({ listBackends: () => Promise.resolve([STOPPED]) }),
  );
  const card = await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(within(card).getByRole('button', { name: 'More actions for shop' }));
  expect(screen.queryByRole('menuitem', { name: 'Settings' })).toBeNull();
  expect(within(card).getByRole('button', { name: 'Start' })).toBeDisabled();
});
it('AC-3 explains an empty backend list without unbuilt actions', async () => {
  renderWithApi(<Home {...props()} />, makeApi());
  expect(await screen.findByText('No backends yet')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'New backend' })).toBeInTheDocument();
  expect(screen.queryByText(/Did you know|soon|coming later/i)).toBeNull();
});

it('AC-4 lists devices with their CA state', async () => {
  renderWithApi(<Home {...props()} />, makeApi({
    listDevices: () => Promise.resolve({
      hasCa: true,
      problems: [],
      devices: [
        { id: 'phone', kind: 'iosSimulator', name: 'iPhone', detail: 'iOS 26', host: 'localhost', trust: 'trusted', trustNote: null, ready: true },
        { id: 'emulator-5554', kind: 'androidEmulator', name: 'Pixel', detail: 'API 35', host: '10.0.2.2', trust: 'notInstalled', trustNote: null, ready: true },
      ],
    }),
  }));
  expect(await screen.findByText('iPhone')).toBeInTheDocument();
  expect(screen.getByText('iOS simulator · iOS 26')).toBeInTheDocument();
  expect(screen.getByText('Trusted')).toBeInTheDocument();
  expect(screen.getByText('Not installed')).toBeInTheDocument();
  expect(screen.getByText('1 of 2 devices trust HTTPS.')).toBeInTheDocument();
});

it('AC-5 names its heading, list, states and progress for assistive technology', async () => {
  renderWithApi(<Home {...props()} />, makeApi({ listBackends: () => Promise.resolve([RUNNING, { ...STOPPED, path: '/work/other', name: 'other' }]) }));
  expect(screen.getAllByRole('heading', { level: 1, name: 'Workspace' })).toHaveLength(1);
  const list = await screen.findByRole('list', { name: 'Backends' });
  expect(within(list).getByRole('listitem', { name: 'shop' })).toBeInTheDocument();
  expect(within(list).getByRole('img', { name: 'Running' })).toBeInTheDocument();
  expect(within(list).getByRole('img', { name: 'Stopped' })).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Get started progress' })).toHaveAttribute('max', '5');
});
it('AC-M23: UX-16 a row has one next step, no repeated name, and opens with a click on it', async () => {
  const callbacks = props();
  const named = { ...RUNNING, path: '/work/Shop', name: 'shop' };
  renderWithApi(<Home {...callbacks} />, makeApi({ listBackends: () => Promise.resolve([named]) }));
  const row = await screen.findByRole('listitem', { name: 'shop' });
  const visible = within(row).getAllByRole('button').filter((button) => button.getAttribute('aria-label') !== 'Open shop');
  expect(visible.map((button) => button.textContent)).toEqual(['Stop', 'Send a sample request', '']);
  expect(visible.at(-1)).toHaveAccessibleName(/^More actions for /);
  expect(within(row).getByText('https://localhost:8556')).toBeInTheDocument();
  expect(within(row).queryByText('/work/Shop')).toBeNull();
  fireEvent.click(within(row).getByRole('button', { name: 'Open shop' }));
  expect(callbacks.onOpen).toHaveBeenCalledWith('/work/Shop');
});
it('AC-10 shares a running backend from its menu and shows the open link on its card (T17.I3)', async () => {
  const callbacks = { ...props(), onShare: vi.fn() };
  const share = {
    url: 'https://calm-river.trycloudflare.com',
    link: 'https://calm-river.trycloudflare.com?key=k1',
    provider: 'cloudflared',
    relay: null,
    visibility: 'private',
    key: 'k1',
    expiry: 'never',
    expiresAt: null,
    readOnly: true,
    rateLimitPerMinute: 120,
    startedAt: '2026-12-13T17:00:00.000Z',
    requests: 2,
  };
  const admin = adminRoutes({ 'GET /share': () => ({ provider: { name: 'cloudflared', available: true }, share, lastEnded: null }) });
  renderWithApi(<Home {...callbacks} />, makeApi({ listBackends: () => Promise.resolve([RUNNING]), admin }));
  const card = await screen.findByRole('listitem', { name: 'shop' });
  const summary = await within(card).findByRole('group', { name: 'Share link of shop' });
  expect(summary).toHaveTextContent('Anyone with the link, read only, stops when you stop it or stop the backend');
  expect(within(summary).getByRole('button', { name: 'Stop sharing shop' })).toBeInTheDocument();
});
it('AC-8: J4 ticks Get started from real use, and the tasks for specialists are in the guide', async () => {
  localStorage.setItem('mockrain.usage', JSON.stringify(['send-request', 'mcp']));
  const callbacks = props();
  renderWithApi(<Home {...callbacks} />, makeApi({ listBackends: () => Promise.resolve([RUNNING]) }));
  const basics = await screen.findByRole('list', { name: 'Get started' });
  for (const name of ['Testing', 'Observe and simulate', 'Power']) expect(screen.queryByRole('list', { name })).toBeNull();
  expect(screen.getByText('2 of 5 done')).toBeInTheDocument();
  expect(within(basics).getByText('Send a request').closest('li')).toHaveTextContent('Done');
  expect(within(basics).getByText('Choose another response for your app').closest('li')).toHaveTextContent('Not done yet');
  fireEvent.click(screen.getByRole('button', { name: 'Show me: Send a request' }));
  expect(callbacks.onShowMe).toHaveBeenCalledWith({ page: 'requests', place: 'runner' });
  localStorage.removeItem('mockrain.usage');
});
it('AC-9: J6 shows one Did you know on Home for a feature not tried yet, once Get started\'s Basics are done', async () => {
  localStorage.setItem('mockrain.usage', JSON.stringify(['connect-app', 'trust-https', 'switch-scenario', 'send-request']));
  const callbacks = props();
  renderWithApi(<Home {...callbacks} />, makeApi({ listBackends: () => Promise.resolve([RUNNING]) }));
  const banner = await screen.findByRole('complementary', { name: 'Did you know' });
  fireEvent.click(within(banner).getByRole('button', { name: 'Show me' }));
  expect(callbacks.onShowMe).toHaveBeenCalledWith({ page: 'requests', place: 'runner' });
  expect(screen.queryByRole('heading', { name: 'Get started' })).toBeNull();
  localStorage.removeItem('mockrain.usage');
});
it('AC-11: J3 makes the Shop API demo from the empty list and opens it', async () => {
  localStorage.clear();
  const callbacks = props();
  const api = makeApi({
    pickNewFolder: () => Promise.resolve({ path: '/work/demo', empty: true, hasBackend: false }),
    createBackend: () => Promise.resolve({ ...STOPPED, path: '/work/demo' }),
    startBackend: () => Promise.resolve({ ...RUNNING, path: '/work/demo' }),
    admin: adminRoutes({ 'GET /snapshots': () => ({ snapshots: [] }), 'POST /snapshots': () => ({ id: 's', name: 'Fresh demo', createdAt: '', bytes: 1, automatic: false }) }),
  });
  renderWithApi(<Home {...callbacks} />, api);
  fireEvent.click(await screen.findByRole('button', { name: 'Try the Shop API demo' }));
  await waitFor(() => { expect(callbacks.onOpen).toHaveBeenCalledWith('/work/demo'); });
});
it('AC-11: J3 shows the demo card for a backend made as the demo', async () => {
  localStorage.clear();
  markDemo(RUNNING.path);
  const callbacks = props();
  const api = makeApi({ listBackends: () => Promise.resolve([RUNNING]), admin: adminRoutes({ 'GET /snapshots': () => ({ snapshots: [] }), 'POST /snapshots': () => ({}) }) });
  renderWithApi(<Home {...callbacks} />, api);
  fireEvent.click(await screen.findByRole('button', { name: 'Learn more: Traffic' }));
  expect(callbacks.onGuide).toHaveBeenCalledWith('traffic');
  localStorage.clear();
});
it('AC-12: J2 opens setup on a first run, and Set up brings it back after Skip', async () => {
  localStorage.clear();
  renderWithApi(<Home {...props()} />, makeApi());
  // Setup is a lazy chunk: its first import can take over a second on a busy machine.
  fireEvent.click(await screen.findByRole('button', { name: 'Skip setup' }, { timeout: 4000 }));
  expect(screen.queryByText(/Step 1 of 5/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Set up' }));
  expect(await screen.findByText('Step 1 of 5: Welcome')).toBeInTheDocument();
  localStorage.clear();
});
it('AC-M23: UX-4 a port clash shows once, on the card, with a Use port button that starts on the free port', async () => {
  const message = 'That port is already in use. Choose another port in Settings, or stop whatever uses it.';
  const clashed = { ...STOPPED, state: 'error' as const, error: message, suggestedPort: 8557 };
  const api = makeApi({
    listBackends: () => Promise.resolve([clashed]),
    startBackend: vi.fn((_path: string, port: number | null) =>
      port === null ? Promise.reject(new Error(message)) : Promise.resolve({ ...RUNNING, port }),
    ),
  });
  renderWithApi(<Home {...props()} />, api);
  const card = await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(within(card).getByRole('button', { name: 'Start' }));
  await waitFor(() => {
    expect(api.startBackend).toHaveBeenCalledWith(STOPPED.path, null);
  });
  await waitFor(() => {
    expect(screen.getAllByText(message)).toHaveLength(1);
  });
  expect(within(card).getByText(message)).toBeInTheDocument();
  fireEvent.click(within(card).getByRole('button', { name: 'Use port 8557' }));
  await waitFor(() => {
    expect(api.startBackend).toHaveBeenLastCalledWith(STOPPED.path, 8557);
  });
});
it('AC-M23: UX-4 Use port N survives the refetch after a failed start, as the desktop fleet now keeps the failure', async () => {
  const message = 'Port 8556 is already in use.';
  const clashed = { ...STOPPED, state: 'error' as const, error: message, suggestedPort: 8557 };
  let failed = false;
  const api = makeApi({
    // The list reads Stopped until a start fails, then keeps reporting the failure (fleet.rs keeps it per backend).
    listBackends: vi.fn(() => Promise.resolve([failed ? clashed : STOPPED])),
    startBackend: vi.fn(() => {
      failed = true;
      return Promise.resolve(clashed);
    }),
  });
  renderWithApi(<Home {...props()} />, api);
  const card = await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(within(card).getByRole('button', { name: 'Start' }));
  await waitFor(() => {
    expect(api.listBackends).toHaveBeenCalledTimes(2);
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(within(await screen.findByRole('listitem', { name: 'shop' })).getByRole('button', { name: 'Use port 8557' })).toBeInTheDocument();
});
it('AC-M23: UX-4 a start the engine refuses outright shows once, on the card', async () => {
  const api = makeApi({
    listBackends: () => Promise.resolve([STOPPED]),
    startBackend: vi.fn(() => Promise.reject(new Error('Only the owner can start this backend.'))),
  });
  renderWithApi(<Home {...props()} />, api);
  const card = await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(within(card).getByRole('button', { name: 'Start' }));
  expect(await within(card).findByText('Only the owner can start this backend.')).toBeInTheDocument();
  expect(screen.getAllByText('Only the owner can start this backend.')).toHaveLength(1);
});
it('AC-M16: a fresh profile sees one nudge on Home', async () => {
  localStorage.clear();
  renderWithApi(<Home {...props()} />, makeApi({ listBackends: () => Promise.resolve([RUNNING]) }));
  await screen.findByRole('listitem', { name: 'shop' });
  await screen.findByRole('heading', { name: 'Get started' });
  expect(document.querySelectorAll('[data-nudge]')).toHaveLength(1);
});

const row = () => screen.findByRole('listitem', { name: 'shop' });
const sampleApi = (more: Parameters<typeof makeApi>[0] = {}) => makeApi({
  listBackends: () => Promise.resolve([RUNNING]),
  admin: adminRoutes({ 'GET /definition': () => ({ name: 'shop', endpoints: [{ id: 'list', type: 'crud', method: 'GET', path: '/products', collection: 'products', action: 'list' }] }) }),
  tryIt: () => Promise.resolve(reply([{ id: 1, title: 'Lamp' }])),
  ...more,
});
it('W7-AC-1: a sample request shows its answer in the row, and then the app is next', async () => {
  localStorage.clear();
  const callbacks = props();
  const api = sampleApi();
  renderWithApi(<Home {...callbacks} />, api);
  const send = within(await row()).getByRole('button', { name: 'Send a sample request' });
  send.focus();
  fireEvent.click(send);
  const answer = await within(await row()).findByRole('region', { name: 'GET /products' });
  expect(await within(answer).findByText('200 OK')).toBeInTheDocument();
  expect(within(answer).getByRole('region', { name: 'Answer of shop' })).toHaveTextContent('Lamp');
  expect(api.tryIt).toHaveBeenCalledWith(RUNNING.path, expect.objectContaining({ method: 'GET', path: '/products' }));
  expect(callbacks.onOpen).not.toHaveBeenCalled();
  const next = within(await row()).getByRole('button', { name: 'Connect your app to shop' });
  expect(next).toHaveFocus();
  expect(next).toHaveTextContent('Connect your app');
  fireEvent.click(next);
  expect(callbacks.onConnect).toHaveBeenCalledWith(RUNNING);
  fireEvent.click(within(answer).getByRole('button', { name: 'Close' }));
  expect(within(await row()).queryByRole('region', { name: 'GET /products' })).toBeNull();
  expect(next).toHaveFocus();
  localStorage.clear();
});
it('W7: an answer that is not a success is shown as it is, and the step stays', async () => {
  localStorage.clear();
  renderWithApi(<Home {...props()} />, sampleApi({ tryIt: () => Promise.resolve(reply({ detail: 'Down' }, 503)) }));
  fireEvent.click(within(await row()).getByRole('button', { name: 'Send a sample request' }));
  expect(await within(await row()).findByText('503 Service Unavailable')).toBeInTheDocument();
  expect(within(await row()).getByRole('button', { name: 'Send a sample request' })).toBeInTheDocument();
});
it('W7: a sample request that gets no answer says why', async () => {
  localStorage.clear();
  renderWithApi(<Home {...props()} />, sampleApi({ tryIt: () => Promise.reject(new Error('connect ECONNREFUSED')) }));
  fireEvent.click(within(await row()).getByRole('button', { name: 'Send a sample request' }));
  expect(await within(await row()).findByText('The backend is not running')).toBeInTheDocument();
  expect(within(await row()).getByRole('button', { name: 'Send a sample request' })).toBeInTheDocument();
});
it('W7: a backend that stopped by itself says what happened, and has Start again and the log', async () => {
  localStorage.clear();
  const crashed = { ...STOPPED, state: 'error' as const, crashed: true, error: 'The engine stopped (exit code 1).\nOut of memory', logTail: ['last words'] };
  const api = makeApi({ listBackends: () => Promise.resolve([crashed]), engineLog: () => Promise.resolve(['{"level":50,"msg":"Out of memory"}']) });
  renderWithApi(<Home {...props()} />, api);
  const crash = await row();
  expect(within(crash).getByRole('img', { name: 'Stopped by itself' })).toBeInTheDocument();
  expect(within(crash).queryByText(/Could not start/)).toBeNull();
  expect(within(crash).getByText(/exit code 1/)).toBeInTheDocument();
  const show = within(crash).getByRole('button', { name: 'Show the log' });
  expect(show).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(show);
  expect(show).toHaveAttribute('aria-expanded', 'true');
  const log = within(crash).getByRole('region', { name: 'Log of shop' });
  await waitFor(() => { expect(log).toHaveTextContent('Out of memory'); });
  fireEvent.click(within(crash).getByRole('button', { name: 'Start again' }));
  await waitFor(() => { expect(api.startBackend).toHaveBeenCalledWith(STOPPED.path, null); });
});
it('W7: the focus stays in the row when Stop goes away', async () => {
  localStorage.clear();
  let now = RUNNING;
  const api = makeApi({ listBackends: () => Promise.resolve([now]), stopBackend: () => { now = STOPPED; return Promise.resolve(STOPPED); } });
  renderWithApi(<Home {...props()} />, api);
  const stop = within(await row()).getByRole('button', { name: 'Stop' });
  stop.focus();
  fireEvent.click(stop);
  await waitFor(() => { expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus(); });
});
it('W7: Start keeps the focus while the backend starts, and does not start twice', async () => {
  localStorage.clear();
  const api = makeApi({ listBackends: () => Promise.resolve([STOPPED]), startBackend: vi.fn(() => new Promise<never>(() => undefined)) });
  renderWithApi(<Home {...props()} />, api);
  const start = within(await row()).getByRole('button', { name: 'Start' });
  start.focus();
  fireEvent.click(start);
  await waitFor(() => { expect(start).toHaveAttribute('aria-disabled', 'true'); });
  fireEvent.click(start);
  expect(start).toHaveFocus();
  expect(api.startBackend).toHaveBeenCalledTimes(1);
});
it('W7: the menu exports the backend, copies its folder and connects the app', async () => {
  const callbacks = props();
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  const api = makeApi({ listBackends: () => Promise.resolve([STOPPED]), exportSnapshot: () => Promise.resolve('/tmp/shop.zip') });
  renderWithApi(<Home {...callbacks} />, api);
  fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Export backend archive (.zip)' }));
  expect(await screen.findByText('Saved to /tmp/shop.zip.')).toHaveAttribute('role', 'status');
  expect(api.exportSnapshot).toHaveBeenCalledWith(STOPPED.path);
  fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Copy folder path, /work/shop' }));
  await waitFor(() => { expect(writeText).toHaveBeenCalledWith(STOPPED.path); });
  fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Connect your app' }));
  expect(callbacks.onConnect).toHaveBeenCalledWith(STOPPED);
});
it('W7: the menu shows the end of a long folder path', async () => {
  renderWithApi(<Home {...props()} />, makeApi({ listBackends: () => Promise.resolve([{ ...STOPPED, path: '/Users/someone/code/a-very-long-project-name-here/backends/shop' }]) }));
  expect(within(await openMenu()).getByRole('menuitem', { name: 'Copy folder path, …/backends/shop' })).toBeInTheDocument();
});
it('W7: in the browser a stopped backend is exported after it starts', async () => {
  renderWithApi(<Home {...props()} />, makeApi({ capabilities: WEB_CAPABILITIES, listBackends: () => Promise.resolve([STOPPED]) }));
  expect(within(await openMenu()).getByRole('menuitem', { name: 'Export backend archive (.zip)' })).toHaveAccessibleDescription('Start the backend first');
});
it('W7: two backends with one name show their folders', async () => {
  const twin = { ...STOPPED, path: '/other/shop' };
  renderWithApi(<Home {...props()} />, makeApi({ listBackends: () => Promise.resolve([STOPPED, twin]) }));
  expect(await screen.findByText('/work/shop')).toBeInTheDocument();
  expect(screen.getByText('/other/shop')).toBeInTheDocument();
});
it('W7: the empty Workspace names the computer at hand', async () => {
  renderWithApi(<Home {...props()} />, makeApi());
  expect(await screen.findByText(/serves it on this computer\./)).toBeInTheDocument();
});
it('W7: Get started ends with the basics, and the tip comes after the suggestions', () => {
  const basics = new Set(['project', 'connect-app', 'trust-https', 'switch-scenario', 'send-request'] as const);
  const more = { setup: false, demo: false, backends: 1 };
  expect(homeNudge({ ...more, used: new Set(['project']), suggestion: true })).toBe('get-started');
  expect(homeNudge({ ...more, used: basics, suggestion: true })).toBe('did-you-know');
  expect(homeNudge({ ...more, used: basics, suggestion: false })).toBe('tip');
});
it('W7: the focus goes to the backend that was made, and to the title when the last one goes', async () => {
  localStorage.clear();
  const api = makeApi({ listBackends: () => Promise.resolve([STOPPED]) });
  renderWithApi(<Home {...props()} focus={{ path: STOPPED.path }} />, api);
  await waitFor(() => { expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus(); });
  cleanup();
  renderWithApi(<Home {...props()} focus={{ path: null }} />, makeApi());
  await waitFor(() => { expect(screen.getByRole('heading', { name: 'Workspace' })).toHaveFocus(); });
});
