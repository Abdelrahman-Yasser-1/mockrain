import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Role } from '../api/team';
import type { HttpRequest } from '../api/types';
import { ToastProvider } from '../components';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, renderWithApi, RUNNING } from '../test/fakeApi';
import { barButton } from '../test/window';
import { initialSignalState, saveSignalState, signalReducer } from '../yard/signalStore';
import { Window } from '../yard/Window';
import { SimulateScreen } from './SimulateScreen';

type Page = Record<string, unknown>;
/** A backend that keeps its two pages as the engine does: a PUT replaces what the page owns, and the network page keeps who may call. */
function engine(network: Page = {}, faults: Page = {}) {
  const state = { network: { listenOnNetwork: true, publicAccess: 'open', ...network } as Page, faults };
  const puts: [string, Page][] = [];
  const put = (page: 'network' | 'faults') => (request: HttpRequest) => {
    const body = JSON.parse(request.body ?? '{}') as Page;
    puts.push([page, body]);
    state[page] = page === 'network' ? { listenOnNetwork: state.network.listenOnNetwork, publicAccess: state.network.publicAccess, ...body } : body;
    return state[page];
  };
  const admin = adminRoutes({
    'GET /settings/network': () => state.network,
    'GET /settings/faults': () => state.faults,
    'PUT /settings/network': put('network'),
    'PUT /settings/faults': put('faults'),
    'GET /definition': () => ({ name: 'shop', port: 8556, endpoints: [], collections: [] }),
    'GET /stats': () => ({ total: 3, faults: { rateLimited: 1, failed: 2, dropped: 0, offline: 4 } }),
  });
  return { admin, puts, state };
}
const onOpenRoutes = vi.fn();
const onViewTraffic = vi.fn();
async function open(backend = engine(), role: Role = 'owner') {
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role={role}>
        <SimulateScreen backend={RUNNING} onOpenRoutes={onOpenRoutes} onViewTraffic={onViewTraffic} />
      </RoleProvider>
    </ToastProvider>,
    makeApi({ admin: backend.admin }),
  );
  await screen.findByRole('radiogroup', { name: 'Delay before each answer' });
  return backend;
}
const delay = () => within(screen.getByRole('radiogroup', { name: 'Delay before each answer' }));
const part = (name: string) => within(screen.getByRole('region', { name }));
const unfold = (name: string) => userEvent.click(part(name).getByRole('heading', { name }));
const folded = (name: string) => screen.getByRole('region', { name }).querySelector('details')?.open === false;
const notice = (text: RegExp | string) => within(screen.getByRole('region', { name: 'Notices' })).findByText(text);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('W5-AC-1: the delay', () => {
  it('S5: the 500 ms header preset takes one click and updates the summary', async () => {
    const backend = engine();
    await open(backend);
    expect(screen.getByText('Normal')).toBeInTheDocument();
    await userEvent.click(delay().getByRole('radio', { name: '500 ms' }));
    await notice('Each answer now waits 500 ms.');
    expect(screen.getByText('500 ms', { selector: 'strong' })).toBeInTheDocument();
    expect(backend.puts).toEqual([['network', { latency: { default: { fixedMs: 500 } } }]]);
  });

  it('a delay set here shows in the status bar at once, and the engine has it for the next call', async () => {
    const backend = engine();
    saveSignalState(signalReducer(initialSignalState(), { type: 'open', backend: RUNNING.path, place: 'simulate' }));
    renderWithApi(<Window />, makeApi({ admin: backend.admin, listBackends: () => Promise.resolve([RUNNING]) }));
    const status = within(await screen.findByRole('group', { name: 'Status' }));
    await userEvent.click(screen.getByLabelText('Status and help'));
    expect(await status.findByRole('button', { name: 'No delay' })).toBeInTheDocument();
    await screen.findByRole('radiogroup', { name: 'Delay before each answer' });
    expect(screen.getByRole('heading', { level: 1, name: 'Simulate' })).toBeInTheDocument();
    expect(delay().getByRole('radio', { name: 'No delay' })).toBeChecked();
    await userEvent.click(delay().getByRole('radio', { name: '1500 ms' }));
    await userEvent.click(screen.getByLabelText('Status and help'));
    expect(await status.findByRole('button', { name: '1500 ms delay' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Simulating: 1500 ms delay' })).toBeInTheDocument();
    expect(await notice('Each answer now waits 1500 ms.')).toBeInTheDocument();
    expect(delay().getByRole('radio', { name: '1500 ms' })).toBeChecked();
    expect(backend.puts).toEqual([['network', { latency: { default: { fixedMs: 1500 } } }]]);
    await userEvent.click(part('Check the effect').getByRole('button', { name: 'View Traffic' }));
    await waitFor(() => { expect(barButton('Traffic')).toHaveAttribute('aria-current', 'page'); });
  });

  it('offers the four delays of the design and your own', async () => {
    await open();
    expect(delay().getAllByRole('radio').map((radio) => radio.closest('label')?.textContent)).toEqual(['No delay', '250 ms', '500 ms', '1500 ms', '3000 ms', 'Your own']);
  });

  it('No delay takes the setting away, and Undo brings it back', async () => {
    const { puts } = await open(engine({ latency: { default: { fixedMs: 250 } }, testMode: true }));
    await userEvent.click(delay().getByRole('radio', { name: 'No delay' }));
    await notice(/^No delay now\./);
    expect(puts.at(-1)).toEqual(['network', { testMode: true }]);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => { expect(puts.at(-1)).toEqual(['network', { testMode: true, latency: { default: { fixedMs: 250 } } }]); });
    await waitFor(() => { expect(delay().getByRole('radio', { name: '250 ms' })).toBeChecked(); });
  });

  it('Your own starts with a delay of its own, takes a number with Enter, and refuses one the engine would refuse', async () => {
    const { puts } = await open();
    await userEvent.click(delay().getByRole('radio', { name: 'Your own' }));
    await waitFor(() => { expect(puts.at(-1)).toEqual(['network', { latency: { default: { fixedMs: 1000 } } }]); });
    const field = screen.getByRole('textbox', { name: 'Delay in milliseconds' });
    expect(field).toHaveValue('1000');
    await userEvent.clear(field);
    await userEvent.type(field, '70000{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('from 0 to 60000');
    expect(puts).toHaveLength(1);
    await userEvent.clear(field);
    await userEvent.type(field, '720{Enter}');
    await notice('Each answer now waits 720 ms.');
    expect(puts.at(-1)).toEqual(['network', { latency: { default: { fixedMs: 720 } } }]);
    expect(field).toHaveFocus();
  });

  it('a random delay takes both numbers before it saves, when the person leaves them', async () => {
    const { puts } = await open(engine({ latency: { default: { fixedMs: 700 } } }));
    expect(delay().getByRole('radio', { name: 'Your own' })).toBeChecked();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of delay' }), 'Random, between two times');
    await waitFor(() => { expect(puts.at(-1)).toEqual(['network', { latency: { default: { minMs: 100, maxMs: 900 } } }]); });
    const shortest = await screen.findByRole('textbox', { name: 'Shortest delay in milliseconds' });
    await userEvent.clear(shortest);
    await userEvent.type(shortest, '2000');
    await userEvent.tab();
    expect(puts).toHaveLength(1);
    const longest = screen.getByRole('textbox', { name: 'Longest delay in milliseconds' });
    expect(longest).toHaveFocus();
    await userEvent.clear(longest);
    await userEvent.type(longest, '4000');
    await userEvent.tab();
    await notice('Each answer now waits 2000 to 4000 ms.');
    expect(puts.at(-1)).toEqual(['network', { latency: { default: { minMs: 2000, maxMs: 4000 } } }]);
  });

  it('a network with a delay of its own is not called No delay, and No delay then really is none', async () => {
    const { puts } = await open(engine({ network: { preset: '3g-slow' } }));
    expect(delay().queryByRole('radio', { checked: true })).toBeNull();
    expect(part('Delay').getByText(/^Slow 3G waits 400 ms by itself\./)).toBeInTheDocument();
    await userEvent.click(delay().getByRole('radio', { name: 'No delay' }));
    await waitFor(() => { expect(puts.at(-1)).toEqual(['network', { network: { preset: '3g-slow' }, latency: { default: { fixedMs: 0 } } }]); });
    await waitFor(() => { expect(delay().getByRole('radio', { name: 'No delay' })).toBeChecked(); });
  });

  it('says when a delay does not reach the app: test mode, and a timeout that holds the call', async () => {
    await open(engine({ latency: { default: { fixedMs: 1500 } }, testMode: true, network: { preset: 'timeout' } }));
    expect(part('Delay').getByText(/Test mode is on, so only a call that asks for the delay gets it\./)).toBeInTheDocument();
    expect(part('Delay').getByText(/Timeout holds every call instead/)).toBeInTheDocument();
  });
});

describe('W5: the rest of Simulate', () => {
  it('has the delay first, then Check the effect, and the rest folded until it is used', async () => {
    await open();
    expect(screen.getAllByRole('heading', { level: 2 }).map((item) => item.textContent)).toEqual(['Delay', 'Check the effect', 'Network', 'Faults', 'Test mode']);
    expect(['Network', 'Faults', 'Test mode'].map(folded)).toEqual([true, true, true]);
    await userEvent.click(part('Check the effect').getByRole('button', { name: 'Open Routes' }));
    expect(onOpenRoutes).toHaveBeenCalledOnce();
  });

  it('a part in use is open, and says its state beside its name', async () => {
    await open(engine({ network: { preset: '4g' }, testMode: true }, { faults: { failureRate: 0.05 } }));
    expect(['Network', 'Faults', 'Test mode'].map(folded)).toEqual([false, false, false]);
    const states = ['Network', 'Faults', 'Test mode'].map((name) => screen.getByRole('region', { name }).querySelector('summary')?.textContent);
    expect(states).toEqual(['Network4G', 'Faults5% server errors (500)', 'Test modeOn']);
  });

  it('Network has every preset, Offline, the speeds of Custom and the time of Timeout', async () => {
    const { puts } = await open(engine({}, { cors: { origins: '*' } }));
    await unfold('Network');
    const network = within(part('Network').getByRole('radiogroup', { name: 'Network' }));
    expect(network.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent)).toEqual(['None', 'Fast Wi-Fi', '4G', 'Slow 3G', 'Timeout', 'Offline', 'Custom']);
    await userEvent.click(network.getByRole('radio', { name: 'Offline' }));
    await notice('Offline: every connection now closes at once.');
    expect(puts).toEqual([['faults', { cors: { origins: '*' }, faults: { offline: true } }]]);
    await userEvent.click(network.getByRole('radio', { name: 'Timeout' }));
    await waitFor(() => { expect(puts.slice(1)).toEqual([['network', { network: { preset: 'timeout' } }], ['faults', { cors: { origins: '*' } }]]); });
    await userEvent.type(await screen.findByRole('textbox', { name: 'Time out after' }), '5000{Enter}');
    await waitFor(() => { expect(puts.at(-1)).toEqual(['network', { network: { preset: 'timeout', timeoutMs: 5000 } }]); });
    await userEvent.click(network.getByRole('radio', { name: 'Custom' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Download speed' }), 'fast{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('The download speed is a number of kilobits per second');
    await userEvent.clear(screen.getByRole('textbox', { name: 'Download speed' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Download speed' }), '300{Enter}');
    await waitFor(() => { expect(puts.at(-1)).toEqual(['network', { network: { preset: 'custom', downloadKbps: 300 } }]); });
  });

  it('Faults keep what the page does not show, and count what went wrong', async () => {
    const { puts } = await open(engine({}, { cors: { origins: '*' }, faults: { failureBody: { error: 'down' }, slowDownload: 64 } }));
    expect(folded('Faults')).toBe(false);
    expect(await part('Faults').findByLabelText('Fault counts')).toHaveTextContent('Since shop started: 1 rate limited, 2 failed, 0 dropped, 4 refused offline.');
    const status = part('Faults').getByRole('textbox', { name: 'Status of a server error' });
    await userEvent.clear(status);
    await userEvent.type(status, '503');
    const rate = part('Faults').getByRole('textbox', { name: 'Server errors' });
    await userEvent.clear(rate);
    await userEvent.type(rate, '12.5{Enter}');
    await notice('12.5% of calls now fail with 503.');
    expect(puts.at(-1)).toEqual(['faults', { cors: { origins: '*' }, faults: { failureBody: { error: 'down' }, slowDownload: 64, failureRate: 0.125, failureStatus: 503 } }]);
    const dropped = part('Faults').getByRole('textbox', { name: 'Dropped connections' });
    await userEvent.clear(dropped);
    await userEvent.type(dropped, '200{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('A percentage from 0 to 100.');
    await userEvent.keyboard('{Escape}');
    expect(dropped).toHaveValue('0');
    await userEvent.click(part('Faults').getByRole('switch', { name: 'Rate limit' }));
    await notice('At most 60 calls in 60 seconds now.');
    await userEvent.selectOptions(part('Faults').getByRole('combobox', { name: 'Counted by' }), 'signed-in user');
    await waitFor(() => { expect(puts.at(-1)?.[1]).toMatchObject({ faults: { rateLimit: { requests: 60, perSeconds: 60, key: 'user' } } }); });
  });

  it('Test mode is a switch that keeps the rest', async () => {
    const { puts } = await open(engine({ network: { preset: '4g' } }));
    await unfold('Test mode');
    await userEvent.click(part('Test mode').getByRole('switch', { name: 'Test mode' }));
    await notice('Test mode is on.');
    expect(puts).toEqual([['network', { network: { preset: '4g' }, testMode: true }]]);
  });

  it('turns everything off with one button and on again with the same one, and keeps test mode and CORS', async () => {
    const faults = { cors: { origins: '*' }, faults: { failureRate: 0.05, failureBody: { error: 'down' } } };
    const { puts, state } = await open(engine({ network: { preset: '3g-slow' }, latency: { default: { fixedMs: 250 } }, testMode: true }, faults));
    expect(screen.getByText('Slow 3G · 250 ms delay · 5% server errors (500)')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Turn everything off' });
    await userEvent.click(button);
    await notice('Nothing is simulated now.');
    expect(puts).toEqual([['network', { testMode: true }], ['faults', { cors: { origins: '*' }, faults: { failureBody: { error: 'down' } } }]]);
    const again = await screen.findByRole('button', { name: 'Turn on again' });
    expect(again).toHaveFocus();
    await userEvent.click(again);
    await waitFor(() => { expect(state.faults).toEqual(faults); });
    expect(state.network).toMatchObject({ network: { preset: '3g-slow' }, latency: { default: { fixedMs: 250 } }, testMode: true });
  });

  it('two quick changes both stay, and Undo takes back only its own', async () => {
    const { state } = await open();
    await unfold('Network');
    fireEvent.click(delay().getByRole('radio', { name: '3000 ms' }));
    fireEvent.click(part('Network').getByRole('radio', { name: '4G' }));
    await waitFor(() => { expect(state.network).toMatchObject({ latency: { default: { fixedMs: 3000 } }, network: { preset: '4g' } }); });
    await notice('Network is now 4G.');
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => { expect(state.network).not.toHaveProperty('network'); });
    expect(state.network).toMatchObject({ latency: { default: { fixedMs: 3000 } } });
  });

  it('reads the settings again before it writes, so a change of a teammate a second ago stays', async () => {
    const { state } = await open();
    state.network = { ...state.network, testMode: true };
    await userEvent.click(delay().getByRole('radio', { name: '250 ms' }));
    await waitFor(() => { expect(state.network).toMatchObject({ testMode: true, latency: { default: { fixedMs: 250 } } }); });
  });

  it('says what went wrong when the backend refuses a change, and shows what is true', async () => {
    const backend = engine();
    const admin = vi.fn((path: string, request: HttpRequest) =>
      request.method === 'PUT' ? Promise.resolve({ status: 400, body: JSON.stringify({ detail: 'The disk is full.' }) }) : backend.admin(path, request));
    await open({ ...backend, admin: admin as unknown as typeof backend.admin });
    await userEvent.click(delay().getByRole('radio', { name: '250 ms' }));
    expect(await notice(/The disk is full\./)).toBeInTheDocument();
    expect(delay().getByRole('radio', { name: 'No delay' })).toBeChecked();
  });

  it('is read-only below admin', async () => {
    await open(engine({ network: { preset: '4g' } }), 'editor');
    expect(screen.getByRole('status', { name: 'View only' })).toHaveTextContent('You are an editor on this team server. Ask an admin to change this.');
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Turn everything off' })).toBeNull();
  });
});
