import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { RequestEntry, RequestEvent } from '../api/types';
import { ToastProvider } from '../components';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, renderWithApi, reply, type RouteHandler } from '../test/fakeApi';

import { HistoryPlace } from './HistoryPlace';

const BACKEND = '/work/shop';
const at = (seconds: number) => new Date(Date.UTC(2026, 11, 25, 10, 0, seconds)).toISOString();
const row = (id: string, source: RunnerHistoryRow['source'], method: string, url: string, over: Partial<RunnerHistoryRow> = {}): RunnerHistoryRow => ({ id, at: at(0), source, request: { method, url, headers: [] }, status: 200, totalMs: 14, size: 2048, ...over });
const ROWS: readonly RunnerHistoryRow[] = [
  row('d', 'draft', 'GET', '{{baseUrl}}/a', { at: at(40), environment: 'Local', status: 402, response: 'Card declined' }),
  row('r', 'route', 'GET', '{{baseUrl}}/a', { at: at(20), environment: 'Local' }),
  row('q', 'request', 'POST', 'https://staging.example.com/v1/orders', { environment: 'Staging', status: 201, request: { method: 'POST', url: 'https://staging.example.com/v1/orders', headers: [{ name: 'x-trace', value: 't1' }, { name: 'authorization', value: '[REDACTED]' }], body: { kind: 'json', text: '{"sku":7}' } } }),
];
const definition = { name: 'shop', endpoints: [{ id: 'a', type: 'static', method: 'GET', path: '/a' }] };
const logged = (over: Partial<RequestEntry> = {}): RequestEntry => ({ id: 1, at: at(20), method: 'GET', url: '/a', status: 200, ms: 3, matchedBy: 'normal', req: {}, res: { headers: { 'x-page': '1' }, body: { ok: true } }, ...over });

function setup(routes: Record<string, RouteHandler> = {}, role: 'viewer' | 'owner' = 'owner') {
  const [onOpen, onOpenRoute, onOpenRoutes] = [vi.fn(), vi.fn(), vi.fn()];
  let push: (event: RequestEvent) => void = () => undefined;
  const api = makeApi({
    onRequest: (handler) => { push = handler; return Promise.resolve(() => undefined); },
    admin: adminRoutes({ 'GET /runner/history': () => ROWS, 'GET /definition': () => definition, ...routes }),
  });
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role={role}>
        <HistoryPlace backend={BACKEND} onOpen={onOpen} onOpenRoute={onOpenRoute} onOpenRoutes={onOpenRoutes} />
      </RoleProvider>
    </ToastProvider>,
    api,
  );
  return { api, onOpen, onOpenRoute, onOpenRoutes, log: (entry: RequestEntry) => { act(() => { push({ backend: BACKEND, entry }); }); } };
}
const table = () => screen.findByRole('table', { name: 'Sent requests' });
const rows = async () => within(await table()).getAllByRole('row').filter((item) => item.classList.contains('call-row'));
const open = async (name: string, index = 0) => {
  fireEvent.click(within(await table()).getAllByRole('button', { name })[index] as HTMLElement);
  return screen.getByRole('region', { name: 'Sent request' });
};
const clipboard = () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return writeText;
};

it('W4-AC-1: a send from Requests, one from a route and a draft test are three rows with their sources', async () => {
  const { api } = setup();
  expect((await rows()).map((item) => [...item.querySelectorAll('.call-cell')].slice(1).map((cell) => cell.textContent))).toEqual([
    ['GET /a', 'Draft test', '402 Payment Required'],
    ['GET /a', 'Route', '200 OK'],
    ['POST https://staging.example.com/v1/orders', 'Requests', '201 Created'],
  ]);
  expect(screen.getByText('3 requests')).toBeInTheDocument();
  expect(api.admin).toHaveBeenCalledWith(BACKEND, expect.objectContaining({ method: 'GET', path: '/runner/history' }));
});

it('W4: History shows what was sent, and opens or saves it in Requests', async () => {
  const { onOpen } = setup();
  const detail = await open('POST https://staging.example.com/v1/orders');
  expect(detail).toHaveTextContent('201 Created');
  expect(detail).toHaveTextContent('Environment Staging');
  expect(within(detail).getByRole('group', { name: 'Request' })).toHaveTextContent('POST https://staging.example.com/v1/orders');
  expect(detail).toHaveTextContent('2.0 KB');
  expect(within(detail).getByLabelText('Request body')).toHaveTextContent('{ "sku": 7 }');
  fireEvent.click(within(detail).getByRole('button', { name: 'Request headers · 2' }));
  expect(within(detail).getByRole('table', { name: 'Request headers' })).toHaveTextContent('x-tracet1');
  expect(within(detail).getByRole('group', { name: 'Response' })).toHaveTextContent('History does not keep the headers and the body of a response.');
  expect(within(detail).queryByRole('button', { name: 'Open route' })).toBeNull();
  expect(within(detail).queryByRole('button', { name: 'Copy response' })).toBeNull();
  await userEvent.click(within(detail).getByRole('button', { name: 'Open in Requests' }));
  expect(onOpen).toHaveBeenLastCalledWith({ entry: ROWS[2], save: false });
  await userEvent.click(within(detail).getByRole('button', { name: 'Save as request' }));
  expect(onOpen).toHaveBeenLastCalledWith({ entry: ROWS[2], save: true });
});

it('W4: shows the response while the log of the engine still has it', async () => {
  const writeText = clipboard();
  const { log, onOpenRoute } = setup();
  await table();
  log(logged());
  const detail = await open('GET /a', 1);
  expect(within(detail).getByRole('group', { name: 'Response · Normal' })).toBeInTheDocument();
  expect(within(detail).getByLabelText('Response body')).toHaveTextContent('"ok": true');
  fireEvent.click(within(detail).getByRole('button', { name: 'Copy response' }));
  expect(await screen.findByText('Copied the response.')).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith('{\n  "ok": true\n}');
  expect(within(detail).getByRole('button', { name: 'Save as response' })).toBeInTheDocument();
  fireEvent.click(await within(detail).findByRole('button', { name: 'Open route' }));
  expect(onOpenRoute).toHaveBeenCalledWith('a', definition.endpoints);
});

it('W4: Send again sends it with its environment, and opens the new row', async () => {
  let kept = [...ROWS];
  const bodies: unknown[] = [];
  setup({
    'GET /runner/history': () => kept,
    'POST /runner/send': (request) => {
      bodies.push(JSON.parse(request.body ?? 'null'));
      kept = [row('new', 'request', 'POST', 'https://staging.example.com/v1/orders', { at: at(50), status: 503 }), ...kept];
      return { status: 503 };
    },
  });
  const detail = await open('POST https://staging.example.com/v1/orders');
  expect(detail).toHaveTextContent('Send again leaves out authorization, because the history hides its value.');
  fireEvent.click(within(detail).getByRole('button', { name: 'Send again' }));
  await waitFor(async () => { expect(await rows()).toHaveLength(4); });
  expect(bodies).toEqual([{ request: { method: 'POST', url: 'https://staging.example.com/v1/orders', headers: [{ name: 'x-trace', value: 't1' }], body: { kind: 'json', text: '{"sku":7}' } }, environment: 'Staging' }]);
  const first = within(await table()).getAllByRole('button', { name: /orders/ })[0];
  expect(first).toHaveAttribute('aria-expanded', 'true');
  expect(first).toHaveFocus();
  expect(screen.getByRole('region', { name: 'Sent request' })).toHaveTextContent('503 Service Unavailable');
});

it('W4: says what cannot be sent again, and that a draft was a test', async () => {
  setup({ 'GET /runner/history': () => [ROWS[0], row('big', 'route', 'POST', '{{baseUrl}}/big', { bodyLeftOut: true })] });
  expect(await open('GET /a')).toHaveTextContent('This was a test of a draft. Send again gets the response that is active now.');
  const detail = await open('POST /big');
  expect(detail).toHaveTextContent('The body was too large to keep, so it cannot be sent again.');
  expect(within(detail).queryByRole('button', { name: 'Send again' })).toBeNull();
});

it('W4: says why a send could not reach its server', async () => {
  setup({ 'GET /runner/history': () => [row('x', 'request', 'GET', 'https://gone.example.com/', { status: undefined, error: 'The address was not found.' })], 'POST /runner/send': () => reply({ detail: 'The address was not found.' }, 502) });
  expect((await rows())[0]).toHaveTextContent('None');
  const detail = await open('GET https://gone.example.com/');
  expect(detail).toHaveTextContent('No response');
  expect(detail).toHaveTextContent('The address was not found.');
  fireEvent.click(within(detail).getByRole('button', { name: 'Send again' }));
  expect(await screen.findByText('Could not send it again: The address was not found.')).toBeInTheDocument();
});

it('W4: filters by words, source, status, method and environment, and resets', async () => {
  setup();
  await table();
  const search = screen.getByRole('searchbox', { name: /^Filter/ });
  fireEvent.change(search, { target: { value: 'draft test' } });
  expect(await rows()).toHaveLength(1);
  expect(screen.getByText('1 of 3 requests')).toBeInTheDocument();
  fireEvent.change(search, { target: { value: 'sku' } });
  expect(await rows()).toHaveLength(1);
  fireEvent.change(search, { target: { value: '' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'errors' } });
  expect(await rows()).toHaveLength(1);
  fireEvent.change(screen.getByRole('combobox', { name: 'Method' }), { target: { value: 'POST' } });
  expect(screen.getByText('No matching requests.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(await rows()).toHaveLength(3);
  expect(search).toHaveFocus();
  fireEvent.change(screen.getByRole('combobox', { name: 'Environment' }), { target: { value: 'Staging' } });
  expect(await rows()).toHaveLength(1);
});

it('W4: History copies a row as cURL and clears every source after asking', async () => {
  let kept = [...ROWS];
  const cleared: string[] = [];
  setup({
    'GET /runner/history': () => kept,
    'POST /runner/code': () => ({ code: 'curl -X POST', warnings: [] }),
    'DELETE /runner/history': (request) => {
      cleared.push(request.path);
      kept = [];
      return { ok: true };
    },
  });
  const writeText = clipboard();
  fireEvent.click(within(await open('GET /a')).getByRole('button', { name: 'Copy as cURL' }));
  expect(await screen.findByText('Copied the cURL command.')).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith('curl -X POST');
  await userEvent.click(screen.getByRole('button', { name: 'Clear history…' }));
  await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Clear history?' })).getByRole('button', { name: 'Clear history' }));
  expect(await screen.findByText('Nothing sent yet.')).toBeInTheDocument();
  expect(cleared).toEqual(['/runner/history']);
});

it('W4: a viewer reads the history and does not change anything', async () => {
  setup({}, 'viewer');
  const detail = await open('GET /a');
  expect(within(detail).queryByRole('button', { name: 'Save as request' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Clear history…' })).toBeNull();
});

it('W2: History says what went wrong when it cannot be read', async () => {
  setup({
    'GET /runner/history': () => {
      throw new Error('The engine did not answer.');
    },
  });
  expect(await screen.findByText('The engine did not answer.')).toBeInTheDocument();
});
