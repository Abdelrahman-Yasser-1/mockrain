import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { TeamApi } from '../api/team';
import type { EventsState, RequestEntry, RequestEvent } from '../api/types';
import { ToastProvider } from '../components';
import { loadDrafts } from '../requests/model';
import { adminRoutes, makeApi, renderWithApi, reply, RUNNING } from '../test/fakeApi';
import { MINUTE } from './traffic';
import { TrafficScreen } from './TrafficScreen';

const entry = (id: number, method: string, url: string, status: number, over: Partial<RequestEntry> = {}): RequestEntry => ({
  id,
  at: new Date(Date.now() - (10 - id) * 1000).toISOString(),
  method,
  url,
  status,
  ms: 5 + id,
  matchedBy: 'normal',
  req: { headers: { authorization: '[REDACTED]' }, body: { password: '[REDACTED]' } },
  res: { body: { ok: true } },
  ...over,
});

const definition = {
  name: 'shop',
  endpoints: [
    { id: 'a', type: 'static', method: 'GET', path: '/a' },
    { id: 'b', type: 'static', method: 'POST', path: '/b' },
  ],
};
type Options = Readonly<{ onOpenRequests?: () => void; onOpenRoute?: (id: string) => void; onOpenRoutes?: () => void; saved?: unknown[]; team?: TeamApi; history?: () => readonly RunnerHistoryRow[]; shows?: string }>;

function setup(onSettings?: () => void, options: Options = {}) {
  let push: (event: RequestEvent) => void = () => undefined;
  let state: (event: EventsState) => void = () => undefined;
  const api = makeApi({
    ...(options.team === undefined ? {} : { team: options.team }),
    onRequest: (handler) => {
      push = handler;
      return Promise.resolve(() => undefined);
    },
    onEventsState: (handler) => {
      state = handler;
      return Promise.resolve(() => undefined);
    },
    engineLog: vi.fn(() => Promise.resolve(['{"msg":"engine started"}'])),
    saveExport: vi.fn(() => Promise.resolve('/tmp/shop-requests.har')),
    tryIt: vi.fn(() => Promise.resolve(reply({ ok: true }, 201))),
    admin: adminRoutes({
      'GET /definition': () => definition,
      'GET /runner/history': () => options.history?.() ?? [],
      'POST /runner/save-scenario': (request) => {
        options.saved?.push(JSON.parse(request.body ?? 'null'));
        return reply({ endpointId: 'POST /b', name: 'Added copy', created: true, scenario: { status: 201 }, droppedHeaders: [] }, 201);
      },
    }),
  });
  function Place() {
    const [here, setHere] = useState(true);
    return (
      <ToastProvider label="Notices" dismissLabel="Dismiss">
        <button type="button" onClick={() => { setHere(!here); }}>Another place</button>
        {here ? <TrafficScreen backend={RUNNING} onSettings={onSettings} onOpenRequests={options.onOpenRequests} onOpenRoute={options.onOpenRoute ?? (() => undefined)} onOpenRoutes={options.onOpenRoutes ?? (() => undefined)} {...(options.shows === undefined ? {} : { shows: options.shows })} /> : null}
      </ToastProvider>
    );
  }
  renderWithApi(<Place />, api);
  return {
    api,
    send: (...items: RequestEntry[]) => {
      act(() => {
        for (const item of items) push({ backend: RUNNING.path, entry: item });
      });
    },
    connect: () => {
      act(() => {
        state({ backend: RUNNING.path, connected: true });
      });
    },
  };
}

const table = () => screen.getByRole('table', { name: 'Requests' });
const rows = () => within(table()).getAllByRole('row').filter((row) => row.classList.contains('call-row'));
const open = (name: string, at = 0) => {
  const button = within(table()).getAllByRole('button', { name })[at];
  if (button === undefined) throw new Error(`No row ${name}`);
  fireEvent.click(button);
  return screen.getByRole('region', { name: 'Request detail' });
};
const line = () => screen.getByText(/newest first/i);
const count = () => screen.getByText(/^[\d,]+( of [\d,]+)? calls?$/);
const clipboard = () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return writeText;
};
const sent = (id: string, method: string, url: string, over: Partial<RunnerHistoryRow> = {}): RunnerHistoryRow => ({ id, at: new Date(Date.now() - 10_000).toISOString(), source: 'route', status: 200, totalMs: 9_000, request: { method, url: `{{baseUrl}}${url}`, headers: [] }, ...over });

describe('TrafficScreen', () => {
  it('S5: a long path keeps the status word and opens the problem before the actions', async () => {
    const { api, send } = setup();
    await waitFor(() => { expect(api.subscribeRequests).toHaveBeenCalled(); });
    const path = '/' + 'item/'.repeat(200);
    send(entry(1, 'GET', path, 400, { missingHeaders: ['x-id'] }));
    expect(rows()[0]).toHaveTextContent('400 Bad Request');
    const detail = open('GET ' + path + ' 1 problem');
    const issue = within(detail).getByText(/Missing required header/);
    const action = within(detail).getByRole('button', { name: /Send again/ });
    expect(issue.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('AC-D3-5, W4: shows calls newest first, each with its time, method and path, status, source, response and duration', async () => {
    const onOpenRoutes = vi.fn();
    const { api, send, connect } = setup(undefined, { onOpenRoutes });
    await waitFor(() => {
      expect(api.subscribeRequests).toHaveBeenCalledWith(RUNNING.path);
    });
    // Without a connection nobody knows if there are calls (T17.W9).
    expect(screen.queryByText('No calls yet.')).toBeNull();
    expect(screen.getByText('Waiting for the calls of this backend.')).toBeInTheDocument();
    connect();
    expect(screen.getByText('No calls yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Routes' }));
    expect(onOpenRoutes).toHaveBeenCalledTimes(1);
    connect();
    send(entry(1, 'GET', '/v1/cart', 200), entry(2, 'GET', '/v1/search', 200, { proxied: true, matchedBy: undefined }), entry(3, 'DELETE', '/v1/nope', 404, { matchedBy: undefined }), entry(4, 'GET', '/v1/cut', 0, { source: 'shared' }));
    expect(line()).toHaveTextContent('Live');
    expect(count()).toHaveTextContent('4 calls');
    expect(within(table()).getAllByRole('columnheader').map((head) => head.textContent)).toEqual(['Time', 'Request', 'Status', 'Source', 'Response', 'Duration']);
    const [cut, first, second, third] = rows();
    expect(cut).toHaveTextContent('Closed');
    expect(cut).toHaveTextContent('Share link');
    expect(first).toHaveTextContent('DEL');
    expect(within(first as HTMLElement).getByRole('button', { name: 'DEL /v1/nope (DELETE)' })).toHaveAttribute('aria-expanded', 'false');
    expect(first).toHaveTextContent('404');
    expect(first).toHaveTextContent('No route');
    expect(second).toHaveTextContent('Passthrough');
    expect(third).toHaveTextContent('200');
    expect(third).toHaveTextContent('Your app');
    expect(third).toHaveTextContent('Normal');
    expect(third).toHaveTextContent('6 ms');
  });

  it('W4-AC-1: names the source of a call that was sent from here, from the history', async () => {
    const history = [sent('d', 'GET', '/d', { source: 'draft' }), sent('r', 'GET', '/r'), sent('q', 'GET', '/q', { source: 'request' })];
    const { send } = setup(undefined, { history: () => history });
    send(entry(1, 'GET', '/q', 200), entry(2, 'GET', '/r', 200), entry(3, 'GET', '/d', 200), entry(4, 'GET', '/mine', 200));
    await waitFor(() => {
      expect(rows().map((row) => row.querySelector('.call-source')?.textContent)).toEqual(['Your app', 'Draft test', 'Route', 'Requests']);
    });
    fireEvent.change(screen.getByRole('searchbox', { name: /^Filter/ }), { target: { value: 'draft test' } });
    expect(rows()).toHaveLength(1);
  });

  it('W4-AC-1: reads the history again when calls arrive, so a send from another window gets its source', async () => {
    let history: RunnerHistoryRow[] = [];
    const { send } = setup(undefined, { history: () => history });
    send(entry(1, 'GET', '/r', 200));
    expect(rows()[0]).toHaveTextContent('Your app');
    history = [sent('r', 'GET', '/r')];
    await waitFor(() => { expect(rows()[0]).toHaveTextContent('Route'); }, { timeout: 3000 });
  });

  it('AC-D3-6, W4: filters by who served it, status and words, says how many are left, and resets', () => {
    const { send } = setup();
    send(entry(1, 'GET', '/v1/cart', 200), entry(2, 'POST', '/v1/checkout', 402), entry(3, 'GET', '/v1/search', 200, { proxied: true, matchedBy: undefined }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Served by' }), { target: { value: 'passthrough' } });
    expect(rows()).toHaveLength(1);
    expect(count()).toHaveTextContent('1 of 3 calls');
    fireEvent.change(screen.getByRole('combobox', { name: 'Served by' }), { target: { value: 'all' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: '4xx' } });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('/v1/checkout');
    fireEvent.change(screen.getByRole('searchbox', { name: /^Filter/ }), { target: { value: 'cart' } });
    expect(screen.getByText('No matching calls.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(rows()).toHaveLength(3);
    expect(screen.getByRole('searchbox', { name: /^Filter/ })).toHaveFocus();
  });

  it('AC-D3-3: draws the last hour per minute and a bar filters the list to its minute', () => {
    const { send } = setup();
    // The newest row is stamped now, so it falls in the current minute's bar whatever second the test runs at.
    send(entry(1, 'GET', '/old', 200, { at: new Date(Date.now() - 5 * MINUTE).toISOString() }), entry(2, 'GET', '/v1/cart', 500, { at: new Date().toISOString() }));
    expect(screen.getByRole('region', { name: 'Last hour' })).toHaveTextContent('2 in the last hour');
    const bars = within(screen.getByRole('group', { name: 'Requests per minute' })).getAllByRole('button');
    expect(bars).toHaveLength(60);
    const last = bars.at(-1);
    if (last === undefined) throw new Error('No bars');
    expect(last).toHaveAccessibleName(/1 request, 1 error$/);
    expect(last).toHaveAttribute('tabindex', '0');
    fireEvent.click(last);
    expect(last).toHaveAttribute('aria-pressed', 'true');
    expect(rows()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Show every minute/ }));
    expect(rows()).toHaveLength(2);
    fireEvent.keyDown(last, { key: 'ArrowLeft' });
    expect(bars.at(-2)).toHaveFocus();
  });

  it('AC-D3-7: Pause holds the list and counts new rows until Resume', () => {
    const { send } = setup();
    send(entry(1, 'GET', '/a', 200));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    send(entry(2, 'GET', '/b', 200), entry(3, 'GET', '/c', 200));
    expect(rows()).toHaveLength(1);
    expect(line()).toHaveTextContent('Paused');
    fireEvent.click(screen.getByRole('button', { name: 'Resume (2 new)' }));
    expect(rows()).toHaveLength(3);
  });

  it('AC-D3-8, W4-AC-2: Clear traffic asks nothing, offers Undo and leaves the history alone', async () => {
    const { api, send } = setup();
    send(entry(1, 'GET', '/a', 200), entry(2, 'GET', '/b', 200));
    fireEvent.click(screen.getByRole('button', { name: 'Clear traffic' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByText('No calls yet.')).toBeInTheDocument();
    expect(screen.getByText('Cleared 2 calls. History keeps what was sent from here.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(rows()).toHaveLength(2);
    await waitFor(() => { expect(api.admin).toHaveBeenCalled(); });
    expect(vi.mocked(api.admin).mock.calls.filter(([, request]) => request.method === 'DELETE')).toEqual([]);
  });

  it('W4-AC-2: what was cleared stays away after another place was open, and Undo still brings it back', () => {
    const { send } = setup();
    const [first, second] = [entry(1, 'GET', '/a', 200), entry(2, 'GET', '/b', 200)];
    send(first, second);
    fireEvent.click(screen.getByRole('button', { name: 'Clear traffic' }));
    fireEvent.click(screen.getByRole('button', { name: 'Another place' }));
    fireEvent.click(screen.getByRole('button', { name: 'Another place' }));
    // The engine sends its log again.
    return waitFor(() => {
      send(first, second, entry(3, 'GET', '/c', 200));
      expect(rows()).toHaveLength(1);
    }).then(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      expect(rows()).toHaveLength(3);
    });
  });

  it('W4: a call that another place asked for shows and has the focus, also when it was cleared', () => {
    const [wanted, other] = [entry(1, 'GET', '/a', 200), entry(2, 'GET', '/b', 200)];
    const { send } = setup(undefined, { shows: `1@${wanted.at}` });
    send(wanted, other);
    expect(within(table()).getByRole('button', { name: 'GET /a' })).toHaveFocus();
    expect(screen.getByRole('region', { name: 'Request detail' })).toHaveTextContent('Normal was chosen');
    fireEvent.click(screen.getByRole('button', { name: 'Clear traffic' }));
    expect(screen.getByText('No calls yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Another place' }));
    fireEvent.click(screen.getByRole('button', { name: 'Another place' }));
    return waitFor(() => {
      send(wanted, other);
      expect(rows()).toHaveLength(1);
      expect(rows()[0]).toHaveTextContent('/a');
    });
  });

  it('AC-D3-9, W4: a row opens in place, with the request and the response side by side', () => {
    const { send } = setup();
    send(
      entry(1, 'GET', '/a', 200),
      entry(2, 'POST', '/b', 201, { scenario: 'Added', matchedBy: 'when', network: { delayMs: 200, delaySource: 'endpoint' }, req: { headers: { authorization: '[REDACTED]', 'user-agent': 'okhttp/4.12.0' }, body: { password: '[REDACTED]' } }, res: { headers: { 'x-request-id': 'r1' }, body: { ok: true } } }),
    );
    const detail = open('POST /b');
    expect(detail).toHaveTextContent('201 Created');
    expect(detail).toHaveTextContent('Added was chosen because the request met its conditions.');
    expect(detail).toHaveTextContent('Android app (okhttp/4.12.0)');
    expect(detail).toHaveTextContent('7 ms');
    expect(detail).toHaveTextContent('Held back 200 ms by the setting of the route.');
    // The row cuts a long address, so the whole one is here.
    expect(within(detail).getByRole('group', { name: 'Request' })).toHaveTextContent('POST /b');
    expect(within(detail).getByRole('group', { name: 'Response · Added' })).toBeInTheDocument();
    expect(within(detail).getByLabelText('Request body')).toHaveTextContent('"password": "[REDACTED]"');
    expect(within(detail).getByLabelText('Response body')).toHaveTextContent('"ok": true');
    expect(within(detail).queryByRole('table', { name: 'Request headers' })).toBeNull();
    fireEvent.click(within(detail).getByRole('button', { name: 'Request headers · 2' }));
    expect(within(detail).getByRole('table', { name: 'Request headers' })).toHaveTextContent('authorization[REDACTED]');
    // The next row opens with its headers too: the person asked to see them.
    const next = open('GET /a');
    expect(within(next).getByRole('table', { name: 'Request headers' })).toBeInTheDocument();
    expect(next).toHaveTextContent('The log has no headers for this response.');
    fireEvent.click(within(next).getByRole('button', { name: 'Request headers · 1' }));
    expect(within(next).queryByRole('table', { name: 'Request headers' })).toBeNull();
    expect(screen.getAllByRole('region', { name: 'Request detail' })).toHaveLength(1);
    fireEvent.click(within(table()).getByRole('button', { name: 'GET /a' }));
    expect(screen.queryByRole('region', { name: 'Request detail' })).toBeNull();
  });

  it('W4: Open route opens the route of the call, and Copy response copies its body', async () => {
    const writeText = clipboard();
    const onOpenRoute = vi.fn();
    const { send } = setup(undefined, { onOpenRoute });
    send(entry(1, 'GET', '/nowhere', 404, { matchedBy: undefined, res: {} }), entry(2, 'POST', '/b', 201));
    const detail = open('POST /b');
    fireEvent.click(await within(detail).findByRole('button', { name: 'Open route' }));
    expect(onOpenRoute).toHaveBeenCalledWith('b', definition.endpoints);
    fireEvent.click(within(detail).getByRole('button', { name: 'Copy response' }));
    expect(await screen.findByText('Copied the response.')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('{\n  "ok": true\n}');
    fireEvent.click(within(detail).getByRole('button', { name: 'Copy as cURL' }));
    expect(await screen.findByText('Copied the cURL command.')).toBeInTheDocument();
    expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/^curl -X POST 'https:\/\/localhost:8556\/b'/));
    const missed = open('GET /nowhere');
    expect(within(missed).queryByRole('button', { name: 'Open route' })).toBeNull();
    expect(within(missed).queryByRole('button', { name: 'Copy response' })).toBeNull();
  });

  it('W9: Copy as cURL has the address on the team server', async () => {
    const writeText = clipboard();
    const { send } = setup(undefined, { team: { me: () => Promise.resolve({ publicOrigin: null }) } as unknown as TeamApi });
    send(entry(2, 'POST', '/b', 201));
    fireEvent.click(within(open('POST /b')).getByRole('button', { name: 'Copy as cURL' }));
    expect(await screen.findByText('Copied the cURL command.')).toBeInTheDocument();
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining(`'${window.location.origin}/b/${RUNNING.path}/b'`));
  });

  it('AC-D3-17, W4: a row says which headers were missing and what did not match the rules', () => {
    const { send } = setup();
    send(entry(1, 'POST', '/v1/checkout', 201, { missingHeaders: ['x-api-key'], requestIssues: [{ path: 'body.shipping', message: 'is required' }] }));
    expect(rows()[0]).toHaveTextContent('2 problems');
    const problems = within(open('POST /v1/checkout 2 problems')).getByRole('group', { name: 'Did not match the rules' });
    expect(problems).toHaveTextContent('Missing required header: x-api-key.');
    send(entry(2, 'GET', '/v1/cart', 200), entry(3, 'GET', '/v1/nope', 404, { matchedBy: undefined }));
    expect(open('GET /v1/cart')).toHaveTextContent('The request met the rules of the route.');
    expect(open('GET /v1/nope')).not.toHaveTextContent('met the rules');
    expect(problems).toHaveTextContent('body.shipping: is required');
  });

  it('AC-D3-14, W4: Send again sends the request through the backend, and opens its new row with the focus', async () => {
    const { api, send } = setup();
    send(entry(1, 'GET', '/a', 200), entry(2, 'POST', '/b', 201, { req: { headers: { authorization: '[REDACTED]', accept: 'text/plain', 'x-trace': 't1' }, body: { qty: 1 } } }));
    const detail = open('POST /b');
    expect(detail).toHaveTextContent('Send again leaves out authorization, because the log hides its value.');
    expect(detail).toHaveTextContent('Send again leaves out x-trace, because the app cannot set it. Copy as cURL keeps it.');
    fireEvent.click(within(detail).getByRole('button', { name: /^Send again/ }));
    await waitFor(() => {
      expect(api.tryIt).toHaveBeenCalledWith(RUNNING.path, { method: 'POST', path: '/b', headers: [['accept', 'text/plain']], body: '{"qty":1}' });
    });
    send(entry(3, 'POST', '/b', 201, { ms: 99 }));
    await waitFor(() => {
      expect(within(table()).getAllByRole('button', { name: 'POST /b' })[0]).toHaveAttribute('aria-expanded', 'true');
    });
    expect(screen.getByRole('region', { name: 'Request detail' })).toHaveTextContent('99 ms');
    const again = within(table()).getAllByRole('button', { name: 'POST /b' })[0] as HTMLElement;
    expect(again).toHaveFocus();
    fireEvent.keyDown(again, { key: 'r', ctrlKey: true });
    await waitFor(() => {
      expect(api.tryIt).toHaveBeenCalledTimes(2);
    });
  });

  it('AC-D3-15, W4: Save as response saves it on the route that sent it', async () => {
    const saved: unknown[] = [];
    const { send } = setup(undefined, { saved });
    send(
      entry(1, 'POST', '/b', 201, { scenario: 'Added', matchedBy: 'when', res: { headers: { 'x-request-id': 'r1' }, body: { id: 7 } } }),
      entry(2, 'GET', '/search', 200, { proxied: true, matchedBy: undefined }),
    );
    expect(within(open('GET /search')).queryByRole('button', { name: 'Save as response' })).toBeNull();
    fireEvent.click(within(open('POST /b')).getByRole('button', { name: 'Save as response' }));
    expect(screen.getByRole('textbox', { name: 'Name of the response' })).toHaveValue('Added copy');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/now has the response/)).toBeInTheDocument();
    expect(saved).toEqual([
      { method: 'POST', url: '/b', name: 'Added copy', response: { status: 201, headers: [{ name: 'x-request-id', value: 'r1' }], encoding: 'utf8', body: '{"id":7}' } },
    ]);
  });

  it('AC-D3-16: Open in Requests opens the request as a new tab of Requests', () => {
    localStorage.clear();
    const onOpenRequests = vi.fn();
    const { send } = setup(undefined, { onOpenRequests });
    send(entry(1, 'GET', '/v1/cart?limit=5', 200, { req: { headers: { accept: 'application/json' } } }));
    fireEvent.click(within(open('GET /v1/cart?limit=5')).getByRole('button', { name: 'Open in Requests' }));
    expect(onOpenRequests).toHaveBeenCalledTimes(1);
    const drafts = loadDrafts(RUNNING.path);
    expect(drafts.tabs).toHaveLength(1);
    expect(drafts.active).toBe(drafts.tabs[0]?.id);
    expect(drafts.tabs[0]?.input.request).toEqual({ method: 'GET', url: '{{baseUrl}}/v1/cart?limit=5', headers: [{ name: 'accept', value: 'application/json' }] });
  });

  it('W4-AC-3: an open row stays open, also when 10,000 newer calls push it out of what is kept', async () => {
    const { send } = setup();
    send(entry(1, 'GET', '/a', 200));
    const detail = open('GET /a');
    send(...Array.from({ length: 10_050 }, (_, index) => entry(index + 2, 'GET', '/more', 200)));
    await waitFor(() => { expect(count()).toHaveTextContent('10,001 calls'); });
    expect(screen.getByRole('region', { name: 'Request detail' })).toBe(detail);
  });

  it('AC-D3-4: Export HAR saves the shown requests as a HAR file', async () => {
    const { api, send } = setup();
    send(entry(1, 'GET', '/a', 200));
    fireEvent.click(screen.getByRole('button', { name: 'Export HAR' }));
    expect(await screen.findByText('Saved 1 request to /tmp/shop-requests.har.')).toBeInTheDocument();
    expect(api.saveExport).toHaveBeenCalledWith('shop-requests', 'har', expect.stringContaining('"url": "https://localhost:8556/a"'));
  });

  it('AC-D3-10, W4: has Requests, Server log and Send to app at its top, and Settings beside them', async () => {
    const onSettings = vi.fn();
    setup(onSettings);
    const tabs = screen.getByRole('tablist', { name: 'Traffic sections' });
    expect(tabs).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Requests', 'Server log', 'Send to app']);
    expect(screen.getByRole('tab', { name: 'Requests' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Server log' }));
    expect(await screen.findByText('engine started')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(onSettings).toHaveBeenCalledTimes(1);
  });

  it('AC-D3-37: keeps Send to app and the list of requests as they are behind the other tabs', async () => {
    const { send } = setup();
    send(entry(1, 'GET', '/a', 200));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Send to app' }));
    expect(await screen.findByRole('heading', { name: 'Send to app' })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Requests' }));
    expect(screen.getByRole('heading', { name: 'Send to app', hidden: true })).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Resume' })).toBeVisible();
  });

  it('AC-D3-10: leaves Settings out for someone who cannot open it', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
  });
});
