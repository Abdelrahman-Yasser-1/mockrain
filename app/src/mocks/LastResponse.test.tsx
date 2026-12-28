import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { EndpointDef, RequestEntry } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { adminRoutes, makeApi, renderWithApi } from '../test/fakeApi';
import { LastResponse, type LastResponseProps } from './LastResponse';
import type { BuiltRequest } from './tryIt';
import type { LastCall, Outcome } from './useCalls';

const endpoint = { id: 'a', type: 'static', method: 'GET', path: '/a', status: 200, scenarios: { empty: { status: 200 } } } as EndpointDef;
const built: BuiltRequest = {
  request: { method: 'GET', path: '/a?x=1', headers: [['Authorization', 'Bearer secret-token-of-mona']], body: null },
  path: '/a',
  leftOut: ['X-Debug'],
  allHeaders: [['X-Debug', '1'], ['Authorization', 'Bearer secret-token-of-mona'], ['X-Mockrain-Draft', 'draft-token']],
};
const entry = (part: Partial<RequestEntry> = {}): RequestEntry => ({ id: 7, at: '2026-12-26T10:00:00Z', method: 'GET', url: '/a?x=1', status: 200, ms: 3, matchedBy: 'normal', scenario: 'normal', req: {}, res: { headers: { 'content-type': 'application/json', 'content-length': '2048' } }, ...part });
const answered = (part: Partial<Extract<Outcome, { kind: 'reply' }>> = {}): Outcome => ({ kind: 'reply', source: 'try', built, reply: { status: 200, body: '{"a":1}', ms: 8, contentType: 'application/json' }, entry: entry(), ...part });
const last = (outcome: Outcome | null, running = false): LastCall => ({ run: 1, running, outcome, ownIds: [7] });

function show(call: LastCall | null, { history = [], ...props }: Partial<LastResponseProps> & { history?: RunnerHistoryRow[] } = {}) {
  const cancel = vi.fn();
  const openMock = vi.fn();
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <LastResponse backend="/work/shop" endpoint={endpoint} origin="http://localhost:8443" last={call} recent={[]} logError={null} canWrite onCancel={cancel} onSaved={() => Promise.resolve()} onOpenView={openMock} {...props} />
    </ToastProvider>,
    makeApi({ admin: adminRoutes({ 'GET /runner/history': () => history }) }),
  );
  return { cancel, openMock, panel: screen.getByRole('region', { name: 'Last response' }) };
}
const open = (name: RegExp) => userEvent.click(screen.getByRole('tab', { name }));

describe('T17.W3b: the last response of a route', () => {
  it('says what to do before the first call', () => {
    const { panel } = show(null);
    expect(panel).toHaveTextContent('Send a request to inspect the result.');
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('has the status with its name, the time, the size and where it came from', () => {
    const { panel } = show(last(answered()));
    for (const text of ['200 OK', '8 ms', '7 B', 'Route · Normal']) expect(panel).toHaveTextContent(text);
    expect(screen.getByRole('textbox', { name: 'Response body' })).toHaveValue('{\n  "a": 1\n}');
  });

  it('names the response that was tested, built-in or saved', () => {
    show(last(answered({ source: 'draft', name: 'serverError', reply: { status: 500, body: '', ms: 1, contentType: null } })));
    expect(screen.getByText('Draft · Server error')).toBeVisible();
    expect(screen.getByText('500 Internal Server Error')).toBeVisible();
    expect(screen.getByText('This response has no body.')).toBeVisible();
  });

  it('says why another response than Normal came, with the way to it', async () => {
    const { openMock, panel } = show(last(answered({ entry: entry({ scenario: 'empty', matchedBy: 'forced' }) })));
    expect(panel).toHaveTextContent('Route · empty');
    expect(panel).toHaveTextContent('it is the active response');
    await userEvent.click(screen.getByRole('button', { name: 'Open Mock response' }));
    expect(openMock).toHaveBeenCalledExactlyOnceWith('mock', 'empty');
  });

  it('W3c: says that a response before it handed over to Normal, which has no name in the log', () => {
    const { panel } = show(last(answered({ entry: entry({ matchedBy: 'then' }) })));
    expect(panel).toHaveTextContent('Normal was sent, because the response before it handed over to it.');
  });

  it('has the headers of the response and the request, without a secret on the screen', async () => {
    const { panel } = show(last(answered()));
    await open(/^Headers · 2/);
    expect(screen.getByRole('table', { name: 'Response headers' })).toHaveTextContent('content-length');
    await open(/^Request/);
    expect(panel).toHaveTextContent('GET http://localhost:8443/a?x=1');
    const sent = screen.getByRole('table', { name: 'Request headers' });
    expect(within(sent).getAllByRole('row').map((row) => row.textContent)).toEqual([expect.stringMatching(/^AuthorizationBearer secr•+mona$/)]);
    expect(panel).toHaveTextContent('X-Debug was left out');
    expect(panel).not.toHaveTextContent(/secret-token|draft-token/);
  });

  it('does not draw a picture as text', () => {
    show(last(answered({ reply: { status: 200, body: '\u0089PNG\ufffd', ms: 2, contentType: 'image/png' }, entry: entry({ res: { headers: { 'content-length': '2048' } } }) })));
    expect(screen.getByText('This is not text: image/png, 2.0 KB. Open the address in a browser to see it.')).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Response body' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy the response body' })).toBeNull();
  });

  it('says what happened to a call that failed, and shows what was sent', async () => {
    const { panel } = show(last({ kind: 'failed', source: 'try', error: 'socket hang up', built }));
    expect(panel).toHaveTextContent('The backend closed the connection');
    await open(/^Request/);
    expect(panel).toHaveTextContent('GET http://localhost:8443/a?x=1');
  });

  it('can be cancelled while it runs, and says so after', async () => {
    const { cancel } = show(last(answered(), true));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancel).toHaveBeenCalledOnce();
  });
  it('says that the backend may have the request of a cancelled call', () => {
    expect(show(last({ kind: 'cancelled' })).panel).toHaveTextContent('Cancelled. The backend may have got the request already.');
  });

  it('lists what the app sent, also before the first call, and why the log cannot be read', () => {
    show(null, { recent: [entry({ id: 1, ms: 31 })] });
    expect(within(screen.getByRole('table', { name: 'Recent calls' })).getAllByRole('row')[1]).toHaveTextContent('31 ms');
  });
  it('W3c: lists a call that this app sent before a reload, and says that it was sent from here', async () => {
    const at = '2026-01-01T09:00:00.000Z';
    show(null, {
      recent: [entry({ id: 1, at: '2026-01-01T08:00:00.000Z' }), entry({ id: 2, at })],
      history: [{ id: 'h', at, source: 'route', status: entry().status, totalMs: 40, request: { method: entry().method, url: `{{baseUrl}}${entry().url}`, headers: [] } }],
    });
    await waitFor(() => { expect(screen.getByRole('tab', { name: /^Recent calls/ })).toHaveTextContent('2'); });
    await screen.findByText('Sent from here');
    const rows = within(screen.getByRole('table', { name: 'Recent calls' })).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent('Sent from here');
    expect(rows[2]).not.toHaveTextContent('Sent from here');
  });
  it('says why the log cannot be read', async () => {
    show(last(answered({ entry: undefined })), { logError: 'It is off.' });
    await open(/^Recent calls/);
    expect(screen.getByText('The request log could not be read: It is off.')).toBeVisible();
    await open(/^Headers/);
    expect(screen.getByText(/has no record of this request/)).toBeVisible();
  });
});
