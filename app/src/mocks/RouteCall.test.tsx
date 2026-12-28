import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Api } from '../api/client';
import type { Role } from '../api/team';
import type { Definition, EndpointDef, HttpRequest, RequestEntry } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, reply, renderWithApi, RUNNING } from '../test/fakeApi';
import { MocksScreen } from './MocksScreen';

const checkout: EndpointDef = {
  id: 'post.checkout',
  type: 'static',
  method: 'POST',
  path: '/checkout',
  status: 201,
  scenarios: { declined: { status: 402, body: { error: 'card_declined' } } },
  request: {
    query: { type: 'object', properties: { currency: { type: 'string', example: 'EGP' } } },
    headers: [{ name: 'Idempotency-Key', required: true, example: 'c0ffee-02' }],
    example: { cartId: 'crt_77' },
  },
};
const definition: Definition = {
  name: 'shop',
  basePath: '/v1',
  endpoints: [checkout, { id: 'get.items', type: 'static', method: 'GET', path: '/items', status: 200 }, { id: 'get.item', type: 'static', method: 'GET', path: '/items/:id', status: 200 }],
};

const entry = (id: number, method: string, url: string, extra: Partial<RequestEntry> = {}): RequestEntry => ({
  id,
  at: '2026-12-13T10:00:00.000Z',
  method,
  url,
  status: 201,
  ms: 4,
  req: { headers: {}, body: undefined },
  res: { headers: {}, body: undefined },
  ...extra,
});

function setup({ role = 'owner', sent = entry(10, 'POST', '/v1/checkout?currency=EGP', { status: 402, scenario: 'declined', matchedBy: 'when', res: { headers: { 'content-type': 'application/json', 'x-request-id': 'r1' }, body: undefined } }),
  tryIt,
}: { role?: Role; sent?: RequestEntry; tryIt?: Api['tryIt'] } = {}) {
  let current = definition;
  const log: RequestEntry[] = [entry(1, 'POST', '/v1/checkout', { status: 201, ms: 31 }), entry(2, 'GET', '/v1/items')];
  const calls = { puts: [] as HttpRequest[], tokens: [] as string[], drafts: [] as unknown[] };
  const api = makeApi({
    admin: adminRoutes({
      'GET /definition': () => current,
      'GET /scenarios': () => ({ active: {}, endpoints: [{ id: 'post.checkout', scenarios: ['declined'] }] }),
      'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
      'GET /users': () => ({
        users: [
          { id: 4, username: 'mona', email: 'mona@acme.test', firstName: 'Mona', lastName: 'S', disabled: false, hasPassword: true, createdAt: '' },
          { id: 5, username: 'gone', email: 'gone@acme.test', firstName: 'G', lastName: 'O', disabled: true, hasPassword: true, createdAt: '' },
        ],
        total: 2,
        skip: 0,
        limit: 100,
      }),
      'POST /users/:id/token': (_request, params) => {
        calls.tokens.push(params.id ?? '');
        return { accessToken: `test.access.token.for.user${params.id ?? ''}`, expiresInMins: 60 };
      },
      'GET /requests': (request) => {
        const after = Number(new URLSearchParams(request.path.split('?')[1] ?? '').get('after') ?? 0);
        return log.filter((item) => item.id > after);
      },
      'PUT /endpoints/:id': (request, params) => {
        calls.puts.push(request);
        const next = JSON.parse(request.body ?? '{}') as EndpointDef;
        current = { ...current, endpoints: (current.endpoints ?? []).map((item) => (item.id === params.id ? next : item)) };
        return { ok: true };
      },
      'POST /drafts': (request) => {
        calls.drafts.push(JSON.parse(request.body ?? '{}'));
        return { token: 'tok-1', header: 'x-mockrain-draft' };
      },
    }),
    tryIt: tryIt ?? vi.fn(() => {
      log.push(sent);
      return Promise.resolve({ ...reply({ error: 'card_declined' }, sent.status), ms: 124 });
    }),
  });
  renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role={role}>
        <MocksScreen backend={RUNNING} />
      </RoleProvider>
    </ToastProvider>,
    api,
  );
  return { api, calls, log };
}

const writeText = vi.fn(() => Promise.resolve());
Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
beforeEach(() => {
  document.documentElement.dataset.os = 'macos';
});
afterEach(() => {
  delete document.documentElement.dataset.os;
  writeText.mockClear();
  vi.unstubAllGlobals();
});

/** The views of the request. The response below has a Body and Headers too. */
const views = async () => within((await screen.findByRole('tablist', { name: 'Route views' })).parentElement ?? document.body);
const view = async (name: RegExp) => { await userEvent.click((await views()).getByRole('tab', { name })); };
const route = async (name: RegExp) => { await userEvent.click(await screen.findByRole('treeitem', { name })); };
const address = () => screen.getByRole('textbox', { name: 'Address' });
const panel = () => screen.getByRole('region', { name: 'Last response' });
const send = async () => { await userEvent.click(await screen.findByRole('button', { name: 'Send' })); };
const sentTo = (api: Api) => vi.mocked(api.tryIt).mock.calls.map(([, request]) => request);
const keys = '{Meta>}{Enter}{/Meta}';

describe('T17.W3b: the call of a route', () => {
  it('starts from the description of the route, and is sent as it was edited, with ⌘↵ from every view', async () => {
    const { api } = setup();
    await screen.findByRole('tree');
    expect(screen.getByRole('combobox', { name: 'Method' })).toHaveValue('POST');
    expect(address()).toHaveTextContent('https://localhost:8556/v1/checkout?currency=EGP');
    await userEvent.type(screen.getByRole('textbox', { name: 'Query param value 1' }), 'X');
    expect(address()).toHaveTextContent('https://localhost:8556/v1/checkout?currency=EGPX');
    await view(/^Headers/);
    expect(screen.getByRole('textbox', { name: 'Header name 1' })).toHaveValue('Idempotency-Key');
    expect(screen.getByText(/so Idempotency-Key is left out/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add header' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Header name 3' }), 'Accept');
    await userEvent.type(screen.getByRole('textbox', { name: 'Header value 3' }), 'application/json');
    await userEvent.keyboard(keys);
    await waitFor(() => { expect(api.tryIt).toHaveBeenCalledTimes(1); });
    expect(sentTo(api)[0]).toEqual({
      method: 'POST',
      path: '/v1/checkout?currency=EGPX',
      headers: [['Content-Type', 'application/json'], ['Accept', 'application/json']],
      body: JSON.stringify({ cartId: 'crt_77' }, null, 2),
    });
    await waitFor(() => { expect(panel()).toHaveTextContent('402 Payment Required'); });
    await view(/^Body$/);
    screen.getByRole('textbox', { name: 'Request body' }).focus();
    await userEvent.keyboard(keys);
    for (const [index, name] of [/^Mock response/, /^Rules/, /^Checks/, /^Settings/].entries()) {
      await view(name);
      await userEvent.keyboard(keys);
      await waitFor(() => { expect(api.tryIt).toHaveBeenCalledTimes(index + 3); });
    }
  });

  it('keeps the edits of a call while other routes are open, and says that they are only for this call', async () => {
    setup();
    await screen.findByRole('tree');
    expect(screen.getByText(/^Only for this call/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start again from the route' })).toBeNull();
    await userEvent.type(screen.getByRole('textbox', { name: 'Query param value 1' }), 'X');
    await route(/^GET \/items$|^GET \/items,/);
    expect(screen.getByText('This call has no query params.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'POST /checkout' }));
    expect(screen.getByRole('textbox', { name: 'Query param value 1' })).toHaveValue('EGPX');
    // They are not unsaved edits of the route: the tab closes without a question, and forgets them.
    await userEvent.click(screen.getByRole('button', { name: 'Start again from the route' }));
    expect(screen.getByRole('textbox', { name: 'Query param value 1' })).toHaveValue('EGP');
    await userEvent.type(screen.getByRole('textbox', { name: 'Query param value 1' }), 'Y');
    await userEvent.click(screen.getByRole('button', { name: 'Close POST /checkout' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await route(/^POST \/checkout/);
    expect(screen.getByRole('textbox', { name: 'Query param value 1' })).toHaveValue('EGP');
  });

  it('fills the values of the path in, and says what is missing without stopping Send', async () => {
    const { api } = setup();
    await route(/^GET \/items\/:id/);
    expect(address()).toHaveTextContent('/v1/items/:id');
    expect(screen.getByText('id has no value, so the address holds :id. Fill it in under Params.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'id' }), '42');
    expect(address()).toHaveTextContent('/v1/items/42');
    expect(screen.queryByText(/has no value/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Change the path of this call' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Path' }), '/more');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Method' }), 'DELETE');
    await send();
    await waitFor(() => { expect(sentTo(api)[0]).toMatchObject({ method: 'DELETE', path: '/v1/items/42/more' }); });
  });

  it('says that the body is not valid JSON before it is sent, and sends it', async () => {
    const { api } = setup();
    await view(/^Body$/);
    fireEvent.change(screen.getByRole('textbox', { name: 'Request body' }), { target: { value: '{ "cartId": ' } });
    expect(screen.getByText('The body is not valid JSON. Send still sends it as it is.')).toBeInTheDocument();
    await send();
    await waitFor(() => { expect(sentTo(api)[0]?.body).toBe('{ "cartId": '); });
  });

  it('keeps the focus of the keyboard when a button does its work and goes away', async () => {
    setup();
    await screen.findByRole('tree');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Method' }), 'DELETE');
    await userEvent.click(screen.getByRole('button', { name: 'Start again from the route' }));
    expect(screen.getByRole('tabpanel', { name: /^Params/ })).toHaveFocus();
    await route(/^GET \/items$|^GET \/items,/);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Method' }), 'POST');
    await view(/^Body$/);
    await userEvent.click(screen.getByRole('button', { name: 'Add a body' }));
    await waitFor(() => { expect(screen.getByRole('textbox', { name: 'Request body' })).toHaveFocus(); });
  });

  it('counts and shows the header that a body brings', async () => {
    setup();
    await route(/^GET \/items$|^GET \/items,/);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Method' }), 'POST');
    await view(/^Headers$/);
    expect(screen.getByText('This call has no headers.')).toBeInTheDocument();
    await view(/^Body$/);
    await userEvent.click(screen.getByRole('button', { name: 'Add a body' }));
    await view(/^Headers · 1$/);
    expect(screen.getByText('Content-Type: application/json goes with it, because the call has a body.')).toBeInTheDocument();
    expect(screen.getByText('This call has no other headers.')).toBeInTheDocument();
  });

  it('says why a call was refused before the route: no sign-in, or no such route', async () => {
    const { log } = setup({ sent: entry(10, 'POST', '/v1/checkout?currency=EGP', { status: 401 }) });
    await send();
    expect(await screen.findByText('This route needs a sign-in, and the call has none.')).toBeInTheDocument();
    expect(screen.queryByText(/No route of this backend/)).toBeNull();
    await userEvent.click(within(panel()).getByRole('button', { name: 'Choose a user in Headers' }));
    expect(screen.getByRole('combobox', { name: 'Act as' })).toBeInTheDocument();
    expect(log).toHaveLength(3);
  });

  it('AC-D1-49: Act as signs the call in as an app user; Nobody removes it', async () => {
    const { api, calls } = setup();
    await view(/^Headers/);
    const actAs = screen.getByRole('combobox', { name: 'Act as' });
    expect(await within(actAs).findByRole('option', { name: 'gone (disabled)' })).toBeDisabled();
    await userEvent.selectOptions(actAs, 'mona');
    expect(await screen.findByText('Signed in as mona')).toBeInTheDocument();
    expect(calls.tokens).toEqual(['4']);
    const signed = screen.getByRole('table', { name: 'Signed-in header' });
    expect(signed).toHaveTextContent('Authorization');
    expect(signed).not.toHaveTextContent('test.access.token.for.user4');
    await send();
    await waitFor(() => { expect(api.tryIt).toHaveBeenCalledTimes(1); });
    expect(sentTo(api)[0]?.headers).toContainEqual(['Authorization', 'Bearer test.access.token.for.user4']);
    await userEvent.selectOptions(actAs, 'Nobody');
    expect(screen.queryByRole('table', { name: 'Signed-in header' })).toBeNull();
    await send();
    await waitFor(() => { expect(api.tryIt).toHaveBeenCalledTimes(2); });
    expect(sentTo(api)[1]?.headers?.some(([name]) => name === 'Authorization')).toBe(false);
  });

  it('AC-D1-50: the response stays with its route, with why it came and the way to the responses', async () => {
    setup();
    await screen.findByRole('tree');
    expect(panel()).toHaveTextContent('Send a request to inspect the result.');
    await send();
    expect(await screen.findByText('Route · declined')).toBeInTheDocument();
    expect(panel()).toHaveTextContent('declined was sent, because the request met its conditions.');
    await route(/^GET \/items$|^GET \/items,/);
    expect(panel()).toHaveTextContent('Send a request to inspect the result.');
    await userEvent.click(screen.getByRole('tab', { name: 'POST /checkout' }));
    expect(panel()).toHaveTextContent('Route · declined');
    await userEvent.click(within(panel()).getByRole('button', { name: 'Open Mock response' }));
    expect(screen.getByRole('tab', { name: 'Mock response' })).toHaveAttribute('aria-selected', 'true');
  });

  it('AC-D1-51: copies the call as cURL and the body, and saves it as a response of the route', async () => {
    const { calls } = setup();
    await send();
    await screen.findByText('Route · declined');
    const more = async (name: string) => {
      await userEvent.click(within(panel()).getByRole('button', { name: 'More for this response' }));
      await userEvent.click(screen.getByRole('menuitem', { name }));
    };
    await more('Copy as cURL');
    expect(writeText).toHaveBeenLastCalledWith(
      `curl -X POST 'https://localhost:8556/v1/checkout?currency=EGP' -H 'Idempotency-Key: c0ffee-02' -H 'Content-Type: application/json' --data-raw '${JSON.stringify({ cartId: 'crt_77' }, null, 2)}'`,
    );
    await userEvent.click(within(panel()).getByRole('button', { name: 'Copy the response body' }));
    expect(writeText).toHaveBeenLastCalledWith(JSON.stringify({ error: 'card_declined' }, null, 2));
    await more('Save as response…');
    const naming = within(panel()).getByRole('form', { name: 'Save as response' });
    const name = within(naming).getByRole('textbox', { name: 'Name of the response' });
    expect(name).toHaveValue('declinedCopy');
    await userEvent.clear(name);
    await userEvent.type(name, 'declined');
    await userEvent.click(within(naming).getByRole('button', { name: 'Save' }));
    expect(await within(naming).findByRole('alert')).toHaveTextContent('This route already has a response named "declined".');
    await userEvent.type(name, 'Again');
    await userEvent.click(within(naming).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved the response "declinedAgain" of POST /checkout.')).toBeInTheDocument();
    expect(calls.puts.map((request) => request.path)).toEqual(['/endpoints/post.checkout']);
    const saved = JSON.parse(calls.puts[0]?.body ?? '{}') as EndpointDef;
    expect(saved).toMatchObject({ id: 'post.checkout', status: 201, request: checkout.request });
    expect(saved.scenarios).toEqual({
      declined: { status: 402, body: { error: 'card_declined' } },
      declinedAgain: { status: 402, body: { error: 'card_declined' }, headers: { 'x-request-id': 'r1' } },
    });
  });

  it('AC-D1-52: lists the recent calls, and marks the ones of Send', async () => {
    setup();
    await screen.findByRole('tree');
    const rows = () => within(screen.getByRole('table', { name: 'Recent calls' })).getAllByRole('row');
    await screen.findByRole('table', { name: 'Recent calls' });
    expect(rows()).toHaveLength(2);
    expect(rows()[1]).toHaveTextContent('31 ms');
    await send();
    await screen.findByText('Route · declined');
    await userEvent.click(screen.getByRole('tab', { name: /^Recent calls/ }));
    expect(screen.getByRole('tab', { name: /^Recent calls/ })).toHaveTextContent('2');
    expect(rows()).toHaveLength(3);
    expect(rows()[1]).toHaveTextContent('Sent from here');
  });

  it('AC-D1-53: a viewer sends but cannot act as a user, test a response or save one', async () => {
    setup({ role: 'viewer', sent: entry(10, 'POST', '/elsewhere') });
    await view(/^Headers/);
    expect(screen.getByRole('combobox', { name: 'Act as' })).toBeDisabled();
    expect(screen.getByText('Making a token needs the editor role.')).toBeInTheDocument();
    await send();
    await waitFor(() => { expect(panel()).toHaveTextContent('201 Created'); });
    await userEvent.click(within(panel()).getByRole('tab', { name: 'Headers' }));
    expect(within(panel()).getByText(/has no record of this request/)).toBeInTheDocument();
    await userEvent.click(within(panel()).getByRole('button', { name: 'More for this response' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Copy as cURL']);
    await userEvent.keyboard('{Escape}');
    await view(/^Settings/);
    expect(screen.getByText('Changing a route needs the editor role.')).toBeInTheDocument();
  });

  it('AC-D1-54: Send in the menu of the tree opens the route and sends it once, with the edits of its call', async () => {
    const { api } = setup();
    await screen.findByRole('tree');
    await userEvent.type(screen.getByRole('textbox', { name: 'Query param value 1' }), 'X');
    await route(/^GET \/items$|^GET \/items,/);
    screen.getByRole('treeitem', { name: /^POST \/checkout/ }).focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Send' }));
    await waitFor(() => { expect(sentTo(api).map((request) => request.path)).toEqual(['/v1/checkout?currency=EGPX']); });
    expect(await screen.findByText('Route · declined')).toBeInTheDocument();
    await route(/^GET \/items$|^GET \/items,/);
    await route(/^POST \/checkout/);
    expect(api.tryIt).toHaveBeenCalledTimes(1);
  });

  it('T17.S3b: a test of a response, saved or not, shows in the same place and says what it was', async () => {
    const { api, calls } = setup();
    await view(/^Mock response/);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Response to edit' }), 'declined');
    await userEvent.click(screen.getByRole('button', { name: 'Test draft' }));
    expect(await screen.findByText('Draft · declined')).toBeInTheDocument();
    expect(calls.drafts).toEqual([{ endpointId: 'post.checkout', name: 'declined', scenario: { status: 402, body: { error: 'card_declined' } } }]);
    expect(sentTo(api)[0]?.headers).toContainEqual(['x-mockrain-draft', 'tok-1']);
    expect(calls.puts).toEqual([]);
  });

  it('marks the tab of a call that runs, and says in its place why a call failed', async () => {
    let fail: (error: Error) => void = () => undefined;
    setup({ tryIt: vi.fn(() => new Promise<never>((_resolve, reject) => { fail = reject; })) });
    await send();
    await waitFor(() => { expect(screen.getByRole('tab', { name: 'POST /checkout, Running' })).toBeInTheDocument(); });
    expect(within(panel()).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    await waitFor(() => { fail(new Error('connect ECONNREFUSED 127.0.0.1:8556')); expect(panel()).toHaveTextContent('The backend is not running'); });
    expect(screen.getByRole('tab', { name: 'POST /checkout' })).toBeInTheDocument();
  });

  it('has a line between the request and the response that moves with the arrow keys', async () => {
    setup();
    const line = await screen.findByRole('separator', { name: 'Resize the response' });
    // Before a Send there is no response, so the request has more of the height.
    expect(line).toHaveAttribute('aria-valuenow', '72');
    await send();
    await waitFor(() => { expect(line).toHaveAttribute('aria-valuenow', '50'); });
    line.focus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(line).toHaveAttribute('aria-valuenow', '48');
  });
  it('keeps the height that a person chose, also before a Send', async () => {
    setup();
    const line = await screen.findByRole('separator', { name: 'Resize the response' });
    line.focus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(line).toHaveAttribute('aria-valuenow', '70');
  });
  it('is one column in a narrow window', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width: 940px'), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    setup();
    expect(await screen.findByRole('region', { name: 'Last response' })).toBeInTheDocument();
    expect(screen.queryByRole('separator', { name: 'Resize the response' })).toBeNull();
  });
});
