import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { keys } from '../hooks/lb';
import { adminRoutes, makeApi, renderWithApi, RUNNING, STOPPED } from '../test/fakeApi';
import { RELEASES } from '../guide/discovery';
import { applyChrome } from '../shell/chrome';
import { bar, barButton, openPlace } from '../test/window';
import { Window } from './Window';
import { NAMES } from './places';
import { AREAS, PLACES, saveSignalState, signalReducer, initialSignalState, type Area } from './signalStore';
const isArea = (value: string): value is Area => AREAS.some((area) => area === value);
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  delete document.documentElement.dataset.os;
});
it.each(['stopped', 'error', 'starting'] as const)(
  'AC-1 shows the %s notice and configured port',
  async (state) => {
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path }));
    renderWithApi(
      <Window />,
      makeApi({
        listBackends: () =>
          Promise.resolve([
            { ...STOPPED, state, error: state === 'error' ? 'Port 8556 is in use' : null },
          ]),
      }),
    );
    const notice = await screen.findByRole(state === 'error' ? 'alert' : 'status', {
      name: 'Backend status',
    });
    expect(notice).toHaveTextContent(
      state === 'error'
        ? 'Port 8556 is in use'
        : state === 'starting'
          ? 'Starting shop'
          : 'shop is stopped. Start it to see and edit its routes, data and settings.',
    );
    // Only a running backend draws the place edge to edge; the sentence keeps the page's own space around it.
    expect(screen.getByText('This page needs shop running.').closest('.signal-place')).toHaveAttribute('class', 'signal-place');
    if (state === 'stopped') {
      expect(screen.getByRole('button', { name: 'State: Stopped' })).toHaveAttribute('title', 'Stopped · :8556');
      expect(within(notice).getByRole('button', { name: 'Start shop' })).toBeInTheDocument();
    }
    if (state === 'error') {
      fireEvent.click(within(notice).getByRole('button', { name: 'Change port' }));
      expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'State: Could not start' })).toBeInTheDocument();
    }
  },
);
it('AC-2 opens Connect from the header', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path }));
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  fireEvent.click(await screen.findByRole('button', { name: 'Connect' }));
  expect(screen.getByRole('dialog', { name: 'Connect to shop' })).toBeInTheDocument();
});

it('W2: the Workspace has its cards and no second list of backends', async () => {
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  expect(await screen.findByRole('listitem', { name: 'shop' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Backends' })).toBeNull();
  expect(screen.queryByRole('button', { name: /sidebar/i })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Show or hide the routes' })).toBeNull();
});

it.each(['viewer', 'admin'] as const)(
  'AC-3 preserves account and Settings permissions for %s',
  async (role) => {
    const unused = () => Promise.reject(new Error('Unexpected team operation'));
    const team: import('../api/team').TeamApi = {
      me: () =>
        Promise.resolve({
          publicOrigin: null,
          account: {
            id: 1,
            email: 'member@example.test',
            name: 'Member',
            owner: false,
            disabled: false,
            totp: false,
            recoveryCodesLeft: 0,
            invitePending: false,
            createdAt: '2026-01-01',
            lastLoginAt: null,
          },
          memberships: [{ backendId: STOPPED.path, role }],
        }),
      changePassword: unused,
      totpSetup: unused,
      totpEnable: unused,
      totpDisable: unused,
      newRecoveryCodes: unused,
      members: unused,
      invite: unused,
      setRole: unused,
      removeMember: unused,
      resetTotp: unused,
      resetLink: unused,
      accounts: unused,
      setDisabled: unused,
      apiKeys: unused,
      createApiKey: unused,
      revokeApiKey: unused,
      audit: unused,
    };
    saveSignalState(
      signalReducer(initialSignalState(), {
        type: 'open',
        backend: STOPPED.path,
        place: 'settings',
      }),
    );
    renderWithApi(<Window />, makeApi({ team, listBackends: () => Promise.resolve([STOPPED]) }));
    const account = await screen.findByRole('button', { name: 'Account: member@example.test' });
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    const sections = await screen.findByRole('navigation', { name: 'Settings sections' });
    if (role === 'viewer') {
      // T17.D4: a viewer opens Settings read-only, without the Team section.
      expect(screen.getByRole('status', { name: 'View only' })).toHaveTextContent('You are a viewer');
      expect(within(sections).queryByRole('button', { name: 'Team' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'State: Stopped' }));
      expect(screen.getByRole('menuitem', { name: 'Start' })).toHaveAccessibleDescription('Only an admin of this backend can do this');
      fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Start' }), { key: 'Escape' });
    } else {
      expect(screen.queryByRole('status', { name: 'View only' })).toBeNull();
      fireEvent.click(within(sections).getByRole('button', { name: 'Team' }));
      expect(screen.getByRole('region', { name: 'Team' })).toHaveTextContent('Start shop to see and change these settings.');
    }
    fireEvent.click(account);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Profile' }));
    expect(screen.getByRole('dialog', { name: /your account/i })).toBeInTheDocument();
  },
);

it.each([
  ['macos', { metaKey: true }],
  ['windows', { ctrlKey: true }],
  ['linux', { ctrlKey: true }],
] as const)(
  'AC-5 opens the shortcuts on %s with modifier %j and restores focus',
  async (os, modifier) => {
    document.documentElement.dataset.os = os;
    renderWithApi(<Window />, makeApi());
    const opener = screen.getByRole('button', { name: /^Quick open/ });
    opener.focus();
    fireEvent.keyDown(document, { key: '/', ...modifier });
    const sheet = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(sheet).toHaveAttribute('aria-modal', 'true');
    const close = within(sheet).getByRole('button', { name: 'Close' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  },
);

it('AC-5 exposes ordered landmarks', async () => {
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  const header = screen.getByRole('banner');
  const rail = bar();
  const main = screen.getByRole('main');
  expect(header.compareDocumentPosition(rail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(rail.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(main).getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(barButton('More')).toHaveAttribute('aria-current', 'true');
  expect(await within(main).findByRole('listitem', { name: 'shop' })).toBeInTheDocument();
});

it('AC-7: the bar and More open every place, and each says what it is (T17.C14, T17.W2)', async () => {
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  await screen.findByRole('listitem', { name: 'shop' });
  await openPlace('Agents');
  expect(barButton('More')).toHaveAttribute('aria-current', 'true');
  expect(screen.getByRole('heading', { level: 1, name: 'Agents' })).toBeInTheDocument();
  expect(await screen.findByText('Start a backend to connect an agent to it.')).toBeInTheDocument();
  await openPlace('Share');
  expect(screen.getByRole('heading', { level: 1, name: 'Share' })).toBeInTheDocument();
  expect(screen.getByText(/Give someone outside your network a link/)).toBeInTheDocument();
  expect(within(await screen.findByRole('list', { name: 'Backends' })).getByRole('button', { name: 'Share a link…' })).toBeDisabled();
  expect(screen.queryByText("This place isn't built yet. A later part of the plan adds it.")).toBeNull();
  await openPlace('Requests');
  expect(barButton('Requests')).toHaveAttribute('aria-current', 'page');
  expect(barButton('More')).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('heading', { level: 1, name: 'Requests' })).toBeInTheDocument();
  expect(screen.getByText('This page needs shop running.')).toBeInTheDocument();
  await openPlace('Data');
  expect(screen.getByRole('heading', { level: 1, name: 'Data' })).toBeInTheDocument();
  expect(within(screen.getByRole('banner')).getByText('shop')).toBeInTheDocument();
  await openPlace('Workspace');
  expect(screen.getByRole('heading', { level: 1, name: 'Workspace' })).toBeInTheDocument();
});

it('AC-7 keeps the Workspace when Routes is chosen with no backends', () => {
  renderWithApi(<Window />, makeApi());
  fireEvent.click(screen.getByRole('button', { name: 'Routes' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Workspace' })).toBeInTheDocument();
});

it('AC-M15, S2: Traffic opened from a backend card menu lights Traffic', async () => {
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  const card = await screen.findByRole('listitem', { name: 'shop' });
  fireEvent.click(within(card).getByRole('button', { name: 'More actions for shop' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Traffic' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Traffic' })).toBeInTheDocument();
  const rail = bar();
  expect(within(rail).getByRole('button', { current: 'page' })).toHaveAccessibleName('Traffic');
});

it('S5: Simulate is its own place, and Settings goes back to its first section', async () => {
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  await screen.findByRole('listitem', { name: 'shop' });
  const rail = bar();
  fireEvent.click(within(rail).getByRole('button', { name: 'Simulate' }));
  expect(within(rail).getByRole('button', { current: 'page' })).toHaveAccessibleName('Simulate');
  expect(screen.getByRole('heading', { level: 1, name: 'Simulate' })).toBeInTheDocument();
  await openPlace('Settings');
  expect(within(rail).queryByRole('button', { current: 'page' })).toBeNull();
  expect(barButton('More')).toHaveAttribute('aria-current', 'true');
  expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
});

it('S8-AC-2: every way into Settings leaves Simulate, and switching backend keeps Simulate', async () => {
  document.documentElement.dataset.os = 'macos';
  const other = { ...STOPPED, path: '/work/blog', name: 'blog' };
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED, other]) }));
  await screen.findByRole('listitem', { name: 'shop' });
  const rail = bar();
  const title = () => screen.getByRole('heading', { level: 1 });
  fireEvent.click(within(rail).getByRole('button', { name: 'Simulate' }));
  expect(title()).toHaveTextContent('Simulate');
  fireEvent.keyDown(document, { key: ',', metaKey: true });
  expect(title()).toHaveTextContent('Settings');
  fireEvent.keyDown(document, { key: '4', metaKey: true });
  expect(title()).toHaveTextContent('Simulate');
  await userEvent.click(screen.getByRole('button', { name: 'Switch backend: shop' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: /^blog/ }));
  expect(await screen.findByRole('button', { name: 'Switch backend: blog' })).toBeInTheDocument();
  expect(title()).toHaveTextContent('Simulate');
});

it('AC-D3-11: mounts the Traffic screen in the Traffic place, with Settings one click away', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place: 'traffic' }));
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([RUNNING]) }));
  expect(await screen.findByRole('tab', { name: 'Requests', selected: true })).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Settings' }));
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Settings');
});

it.each(PLACES)(
  'AC-5 gives the hosted %s page one primary heading',
  async (place) => {
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path, place }));
    renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
    await screen.findByRole('button', { name: 'Connect' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: NAMES[place] })).toBeInTheDocument();
  },
);

/** Help for this screen, which opens the guide page of the place beside it. The keys are the ones of the test's system. */
const besideKey = () => fireEvent.keyDown(document, { key: '?', code: 'Slash', ctrlKey: true, shiftKey: true });
it('AC-6 J1 opens the Guide panel beside the screen and Esc returns focus to the opener', async () => {
  renderWithApi(<Window />, makeApi());
  const opener = barButton('Traffic');
  opener.focus();
  besideKey();
  const panel = screen.getByRole('complementary', { name: 'Guide' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(within(panel).getByRole('region', { name: 'Workspace' })).toBeInTheDocument();
  expect(within(panel).getByRole('searchbox', { name: 'Search help' })).toHaveFocus();
  expect(within(panel).getByRole('button', { name: 'Show tips' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(panel).getByRole('button', { name: 'Reset tips and tours' })).toBeInTheDocument();
  expect(panel).toHaveTextContent(/Works offline · \d+ pages/);
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('complementary', { name: 'Guide' })).toBeNull();
  expect(opener).toHaveFocus();
});
it('AC-6 J1 the Guide panel follows the screen until a page is picked for it', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path }));
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  await screen.findByRole('button', { name: 'Connect' });
  besideKey();
  const panel = screen.getByRole('complementary', { name: 'Guide' });
  expect(within(panel).getByRole('region', { name: 'Routes' })).toBeInTheDocument();
  await userEvent.type(within(panel).getByRole('searchbox', { name: 'Search help' }), 'Port already');
  await userEvent.click(within(panel).getByRole('button', { name: 'Port already in use' }));
  expect(within(panel).getByRole('region', { name: 'Port already in use' })).toBeInTheDocument();
  await openPlace('Workspace');
  expect(within(screen.getByRole('complementary', { name: 'Guide' })).getByRole('region', { name: 'Workspace' })).toBeInTheDocument();
});
it('AC-6 J1 the Help menu toggles tips and resets tips and tours', async () => {
  localStorage.setItem('mockrain.tours.seen', '["responses"]');
  renderWithApi(<Window />, makeApi());
  await userEvent.click(screen.getByRole('button', { name: /^Quick open/ }));
  await userEvent.type(screen.getByRole('combobox'), '>Hide tips');
  await userEvent.click(screen.getByRole('option', { name: 'Hide tips' }));
  expect(localStorage.getItem('mockrain.tips.enabled')).toBe('false');
  await userEvent.click(screen.getByRole('button', { name: /^Quick open/ }));
  await userEvent.type(screen.getByRole('combobox'), '>Reset tips');
  await userEvent.click(screen.getByRole('option', { name: 'Reset tips and tours' }));
  expect(localStorage.getItem('mockrain.tours.seen')).toBeNull();
});
it('AC-8: J4 "Show me" opens the place on a backend with its guide page beside it', async () => {
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  // The Workspace has the first tasks, and Help the others (T17.W7).
  await screen.findByRole('list', { name: 'Get started' });
  expect(screen.queryByRole('button', { name: 'Show me: Export OpenAPI' })).toBeNull();
  await userEvent.click(barButton('Help'));
  await userEvent.click(await screen.findByRole('button', { name: 'Show me: Export OpenAPI' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Routes' })).toBeInTheDocument();
  expect(within(screen.getByRole('complementary', { name: 'Guide' })).getByRole('region', { name: 'Export the backend' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Close the guide' }));
  await userEvent.click(barButton('Help'));
  await userEvent.click(await screen.findByRole('button', { name: 'Show me: Connect an AI agent' }));
  expect(await screen.findByRole('dialog', { name: 'Connect an agent' })).toHaveTextContent('AI agents · 1 of 3');
});
it('AC-10: J5 the Guide panel starts the tour of its page, and Esc leaves it', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path }));
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  await screen.findByRole('button', { name: 'Connect' });
  besideKey();
  await userEvent.click(screen.getByRole('button', { name: 'Show me: the Routes tour' }));
  const card = await screen.findByRole('dialog', { name: 'Routes' });
  expect(card).toHaveTextContent('Routes · 1 of 5');
  expect(screen.queryByRole('complementary', { name: 'Guide' })).toBeNull();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog', { name: 'Routes' })).toBeNull();
  expect(localStorage.getItem('mockrain.tours.seen')).toBe('["mocks"]');
});
it('AC-6 uses Connect as the screen while connecting and returns help focus to Connect', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path }));
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED]) }));
  await userEvent.click(await screen.findByRole('button', { name: 'Connect' }));
  const link = screen.getByRole('button', { name: 'Learn more' });
  await userEvent.click(link);
  const sheet = screen.getByRole('dialog', { name: 'Help: Connect' });
  expect(within(sheet).getByRole('region', { name: 'Connect' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('dialog', { name: 'Connect to shop' })).toBeInTheDocument();
  expect(link).toHaveFocus();
});
it('AC-6 supports Command Shift / with the actual shifted key and finds guide pages in the palette', async () => {
  document.documentElement.dataset.os = 'macos';
  renderWithApi(<Window />, makeApi());
  fireEvent.keyDown(document, { key: '?', code: 'Slash', metaKey: true, shiftKey: true });
  expect(screen.getByRole('complementary', { name: 'Guide' })).toBeInTheDocument();
  fireEvent.keyDown(document, { key: '?', code: 'Slash', metaKey: true, shiftKey: true });
  expect(screen.queryByRole('complementary', { name: 'Guide' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /^Quick open/ }));
  const input = screen.getByRole('combobox');
  await userEvent.type(input, '?Port already');
  expect(screen.queryByRole('option', { name: /Open folder/ })).toBeNull();
  const result = screen.getByRole('option', { name: 'Port already in use' });
  expect(result).toHaveTextContent('Start a backend again');
  await userEvent.click(result);
  expect(await screen.findByRole('heading', { level: 1, name: 'Help' })).toBeInTheDocument();
  const panel = screen.getByRole('main');
  expect(within(panel).getByRole('region', { name: 'Port already in use' })).toBeInTheDocument();
  await userEvent.type(within(panel).getByRole('searchbox', { name: 'Search help' }), 'Trust HTTPS');
  await userEvent.click(within(panel).getByRole('button', { name: 'Trust HTTPS on a device' }));
  expect(within(panel).getByRole('region', { name: 'Trust HTTPS on a device' })).toBeInTheDocument();
});

describe('the three window chromes (T17.C13, Night Yard shell T17.C14)', () => {
  afterEach(() => {
    delete document.documentElement.dataset.platform;
    delete document.documentElement.dataset.os;
  });

  const screens = [
    ['home', 'Workspace'],
    ['mocks', 'Routes'],
    ['history', 'History'],
    ['traffic', 'Traffic'],
    ['simulate', 'Simulate'],
    ['data', 'Data'],
    ['content', 'Content'],
    ['runner', 'Requests'],
    ['settings', 'Settings'],
    ['agents', 'Agents'],
    ['share', 'Share'],
    ['whats-new', "What's new"],
    ['about', 'About'],
    ['help', 'Help'],
  ] as const;

  it.each(
    (['macos', 'windows', 'linux'] as const).flatMap((chrome) =>
      screens.map(([place, heading]) => [chrome, place, heading] as const),
    ),
  )(
    'renders %s %s with one heading, the bar and a header that drags the window',
    async (chrome, place, heading) => {
      applyChrome(document.documentElement, chrome);
      const open = signalReducer(initialSignalState(), {
        type: 'open',
        backend: STOPPED.path,
        ...(place === 'home' || isArea(place) ? {} : { place }),
      });
      saveSignalState(
        place === 'home'
          ? signalReducer(open, { type: 'home' })
          : isArea(place)
            ? signalReducer(open, { type: 'area', area: place })
            : open,
      );
      const { container } = renderWithApi(
        <Window />,
        makeApi({ listBackends: () => Promise.resolve([STOPPED]) }),
      );
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(container.querySelector('.yard-header')).toHaveAttribute(
        'data-tauri-drag-region',
        'deep',
      );
      expect(bar()).toBeInTheDocument();
    },
  );
});

it('AC-D1-16: "Fields from" on a crud route opens its table in Data', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place: 'mocks' }));
  const collections = [
    { name: 'products', fields: [{ name: 'title', type: 'string' }], rows: 0 },
    { name: 'cart_items', fields: [{ name: 'note', type: 'string' }], rows: 0 },
  ];
  const definition = {
    name: 'shop',
    collections,
    endpoints: [{ id: 'post.items', type: 'crud', method: 'POST', path: '/items', collection: 'cart_items', action: 'create' }],
  };
  renderWithApi(
    <Window />,
    makeApi({
      listBackends: () => Promise.resolve([RUNNING]),
      admin: adminRoutes({
        'GET /definition': () => definition,
        'GET /scenarios': () => ({ active: {}, endpoints: [] }),
        'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
        'GET /collections': () => collections,
        'GET /collections/:name/rows': () => ({ rows: [], total: 0 }),
      }),
    }),
  );
  await userEvent.click(await screen.findByRole('tab', { name: 'Rules' }, { timeout: 5000 }));
  await userEvent.click(await screen.findByRole('button', { name: 'Fields from cart_items →' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Data' })).toBeInTheDocument();
  const list = await screen.findByRole('navigation', { name: 'Data sections' });
  // The list shows before its tables are read.
  expect(await within(list).findByRole('button', { current: 'page' })).toHaveTextContent('cart_items');
});
it('AC-D4-43: removing the backend from Settings, Backup goes Home and takes it off the list', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path, place: 'settings' }));
  let list = [STOPPED];
  const api = makeApi({
    listBackends: () => Promise.resolve(list),
    removeBackend: (path: string) => {
      list = list.filter((backend) => backend.path !== path);
      return Promise.resolve();
    },
  });
  renderWithApi(<Window />, api);
  const sections = await screen.findByRole('navigation', { name: 'Settings sections' });
  await userEvent.click(within(sections).getByRole('button', { name: 'Backup' }));
  await userEvent.click(within(screen.getByRole('group', { name: 'Remove this backend' })).getByRole('button', { name: 'Remove…' }));
  await userEvent.type(within(screen.getByRole('dialog', { name: 'Remove shop?' })).getByLabelText('Type shop to confirm'), 'shop{Enter}');
  expect(await screen.findByRole('heading', { level: 1, name: 'Workspace' })).toBeInTheDocument();
  expect(barButton('More')).toHaveAttribute('aria-current', 'true');
  expect(screen.queryByRole('navigation', { name: 'Settings sections' })).toBeNull();
});

describe('AC-M23: UX-1 switching the backend from the header', () => {
  const OTHER = { ...STOPPED, path: '/work/blog', name: 'blog' };
  it('switches backend from the breadcrumb and stays in Content', async () => {
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path, place: 'content' }));
    renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED, OTHER]) }));
    fireEvent.click(await screen.findByRole('button', { name: 'Switch backend: shop' }));
    const switcher = screen.getByRole('menu', { name: 'Backends' });
    expect(within(switcher).getByRole('menuitem', { name: /^shop/ })).toHaveAttribute('aria-current', 'true');
    fireEvent.click(within(switcher).getByRole('menuitem', { name: /^blog/ }));
    expect(await screen.findByRole('button', { name: 'Switch backend: blog' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Content' })).toBeInTheDocument();
  });
  it('moves through the switcher with the arrow keys and Enter', async () => {
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: STOPPED.path, place: 'settings' }));
    renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([STOPPED, OTHER]) }));
    await userEvent.click(await screen.findByRole('button', { name: 'Switch backend: shop' }));
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByRole('button', { name: 'Switch backend: blog' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Settings');
  });
});

it.each(PLACES)('AC-M16: a fresh profile sees at most one nudge in %s', async (place) => {
  localStorage.clear();
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place }));
  renderWithApi(<Window />, makeApi({ listBackends: () => Promise.resolve([RUNNING]) }));
  await screen.findByRole('button', { name: 'Switch backend: shop' });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(document.querySelectorAll('[data-nudge]').length).toBeLessThanOrEqual(1);
});

describe('W2: the routes column', () => {
  const definition = { name: 'shop', collections: [], endpoints: [{ id: 'get.a', type: 'static', method: 'GET', path: '/a', response: { status: 200, body: {} } }] };
  const openRoutes = async () => {
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place: 'mocks' }));
    renderWithApi(
      <Window />,
      makeApi({
        listBackends: () => Promise.resolve([RUNNING]),
        admin: adminRoutes({
          'GET /definition': () => definition,
          'GET /scenarios': () => ({ active: {}, endpoints: [] }),
          'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
        }),
      }),
    );
    await screen.findByRole('heading', { level: 2, name: 'Routes' });
  };
  const column = () => screen.queryByRole('heading', { level: 2, name: 'Routes' });
  it.each([
    ['macos', { key: 'b', metaKey: true }],
    ['windows', { key: 'b', ctrlKey: true }],
    ['linux', { key: 'b', ctrlKey: true }],
  ] as const)('the %s shortcut and the header button hide it and bring it back', async (os, keys) => {
    document.documentElement.dataset.os = os;
    await openRoutes();
    const toggle = screen.getByRole('button', { name: 'Show or hide the routes' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')).toBeInTheDocument();
    fireEvent.keyDown(document, keys);
    expect(column()).toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(column()).toBeInTheDocument();
  });
  it('hiding it with the focus inside puts the focus on the button that brings it back', async () => {
    document.documentElement.dataset.os = 'macos';
    await openRoutes();
    screen.getByRole('treeitem', { name: /GET \/a/ }).focus();
    fireEvent.keyDown(document, { key: 'b', metaKey: true });
    expect(screen.getByRole('button', { name: 'Show or hide the routes' })).toHaveFocus();
  });
});

describe('W3a: in a window up to 940 px wide the routes open over the page', () => {
  const definition = { name: 'shop', endpoints: [{ id: 'get.a', type: 'static', method: 'GET', path: '/a' }, { id: 'get.b', type: 'static', method: 'GET', path: '/b' }] };
  const openNarrow = async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 940px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place: 'mocks' }));
    renderWithApi(
      <Window />,
      makeApi({
        listBackends: () => Promise.resolve([RUNNING]),
        admin: adminRoutes({
          'GET /definition': () => definition,
          'GET /scenarios': () => ({ active: {}, endpoints: [] }),
          'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
        }),
      }),
    );
    await screen.findByRole('heading', { level: 2, name: 'GET /a' });
  };
  const tree = () => screen.queryByRole('tree', { name: 'Routes' });
  const toggle = () => screen.getByRole('button', { name: 'Show or hide the routes' });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('they start closed; the button opens them, and Escape closes them and gives it the focus back', async () => {
    await openNarrow();
    expect(tree()).toBeNull();
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle());
    expect(tree()).toBeInTheDocument();
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('searchbox', { name: 'Filter routes' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(tree()).toBeNull();
    expect(toggle()).toHaveFocus();
  });
  it('opening a route closes them, and the menu of a route does not', async () => {
    await openNarrow();
    await userEvent.click(toggle());
    fireEvent.contextMenu(screen.getByRole('treeitem', { name: /^GET \/b/ }), { clientX: 5, clientY: 5 });
    await userEvent.keyboard('{Escape}');
    expect(tree()).toBeInTheDocument();
    await userEvent.click(screen.getByRole('treeitem', { name: /^GET \/b/ }));
    expect(tree()).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'GET /b' })).toBeInTheDocument();
    expect(toggle()).toHaveFocus();
  });
  it('leaving Routes closes them', async () => {
    await openNarrow();
    await userEvent.click(toggle());
    await openPlace('History');
    await openPlace('Routes');
    await screen.findByRole('heading', { level: 2, name: 'GET /a' });
    expect(tree()).toBeNull();
  });
});

it("S8-AC-5: What's new and About open from More and the palette, and About leads to the other two", async () => {
  renderWithApi(<Window />, makeApi());
  await openPlace('About');
  expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
  await userEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Keyboard shortcuts' }));
  expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(within(screen.getByRole('main')).getByRole('button', { name: "What's new" }));
  expect(await screen.findByRole('heading', { level: 1, name: "What's new" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Quick open/ }));
  await userEvent.type(screen.getByRole('combobox'), '>About');
  await userEvent.click(screen.getByRole('option', { name: 'About Mockrain' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
});
it("S8-AC-6: opening on What's new after an update shows the place without the dialog, and marks it seen", async () => {
  localStorage.setItem('mockrain.whatsnew.seen', '');
  saveSignalState(signalReducer(initialSignalState(), { type: 'area', area: 'whats-new' }));
  renderWithApi(<Window />, makeApi());
  expect(await screen.findByRole('heading', { level: 1, name: "What's new" })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(localStorage.getItem('mockrain.whatsnew.seen')).toBe(RELEASES[0]?.version);
});

it('S8-AC-13: leaving a record with unsaved changes asks first, from the bar and from the Data column', async () => {
  const collection = { name: 'products', fields: [{ name: 'title', type: 'string' }] };
  renderWithApi(
    <Window />,
    makeApi({
      listBackends: () => Promise.resolve([RUNNING]),
      admin: adminRoutes({
        'GET /collections': () => [collection],
        'GET /definition': () => ({ name: 'shop', port: 8556, endpoints: [], collections: [collection] }),
        'GET /data/:collection': () => ({ rows: [], total: 0, skip: 0, limit: 50 }),
      }),
    }),
  );
  const rail = bar();
  await screen.findByRole('listitem', { name: 'shop' });
  await userEvent.click(within(rail).getByRole('button', { name: 'Data' }));
  await userEvent.click((await screen.findAllByRole('button', { name: 'New record' }))[0] as HTMLElement);
  const title = () => screen.findByRole('textbox', { name: /^title/i });
  await userEvent.type(await title(), 'Lamp');
  await userEvent.click(within(rail).getByRole('button', { name: 'Traffic' }));
  await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Keep editing' }));
  expect(await title()).toHaveValue('Lamp');
  await userEvent.click(screen.getByRole('button', { name: 'Users and tokens' }));
  await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Discard changes' }));
  expect(screen.queryByRole('textbox', { name: /^title/i })).toBeNull();
  await openPlace('About');
  expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
});

it('W9: says above the page that the connection is lost, and keeps the page', async () => {
  saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path }));
  let lost = false;
  const { queryClient } = renderWithApi(<Window />, makeApi({ listBackends: () => (lost ? Promise.reject(new Error('No connection to Mockrain.')) : Promise.resolve([RUNNING])) }));
  await screen.findByRole('button', { name: 'Connect' });
  lost = true;
  await queryClient.refetchQueries({ queryKey: keys.backends });
  const notice = await screen.findByRole('alert', { name: 'Connection' });
  expect(notice).toHaveTextContent('No connection to Mockrain.');
  expect(screen.getByRole('button', { name: 'State: State unknown' })).toBeInTheDocument();
  expect(notice).toHaveClass('signal-notice', 'error');
  expect(screen.getByRole('button', { name: 'Connect' })).toBeInTheDocument();
  lost = false;
  await waitFor(() => { expect(screen.queryByRole('alert', { name: 'Connection' })).not.toBeInTheDocument(); }, { timeout: 4000 });
  expect(screen.getByRole('button', { name: /^State: Running/ })).toBeInTheDocument();
});
