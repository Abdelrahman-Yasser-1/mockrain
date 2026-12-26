import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Role } from '../api/team';
import type { Definition, EndpointDef, RequestEntry } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { renderWithApi, RUNNING } from '../test/fakeApi';
import { routeEngine } from '../test/routeEngine';
import { MocksScreen } from './MocksScreen';

const search = {
  id: 'search', type: 'static', method: 'POST', path: '/search/:area', status: 200, body: { ok: true },
  request: {
    query: { type: 'object', properties: { page: { type: 'integer', minimum: 1 } }, required: ['page'] },
    body: { type: 'object', properties: { word: { type: 'string', example: 'tea' } }, required: ['word'] },
  },
} as EndpointDef;
const entry = (part: Partial<RequestEntry>): RequestEntry => ({ id: 1, at: '2026-12-26T10:00:00Z', method: 'POST', url: '/search/a', status: 200, ms: 2, matchedBy: 'normal', req: { headers: {} }, res: { headers: {} }, ...part });

async function setup({ route = search, log = [], role = 'owner', more = {} }: { route?: EndpointDef; log?: RequestEntry[]; role?: Role; more?: Partial<Definition> } = {}) {
  const engine = routeEngine({ name: 'shop', endpoints: [route], ...more }, { 'GET /requests': () => log });
  const { queryClient } = renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role={role}><MocksScreen backend={RUNNING} /></RoleProvider>
    </ToastProvider>,
    engine.api,
  );
  await userEvent.click(await screen.findByRole('tab', { name: 'Rules' }));
  return { ...engine, reread: () => act(() => queryClient.invalidateQueries()) };
}
const table = (name: string) => screen.getByRole('table', { name });
const box = (name: string) => screen.getByRole('textbox', { name });
const save = () => userEvent.click(within(screen.getByRole('group', { name: 'Unsaved request changes' })).getByRole('button', { name: 'Save' }));
const requestOf = (route: EndpointDef | undefined) => (route?.type === 'static' ? route.request : undefined);

describe('W3c: Rules', () => {
  it('says what the last call got wrong, in the list and beside the field, and what the app got all the same', async () => {
    await setup({ log: [entry({ missingHeaders: ['X-Tenant'], requestIssues: [{ path: 'query.page', message: 'This field is required.' }, { path: 'body.word', message: 'This is not text.' }] })] });
    const last = await screen.findByRole('region', { name: 'The last request' });
    await waitFor(() => { expect(within(last).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Header X-Tenant: This header is required.', 'Query param page: This field is required.', 'Body field word: This is not text.']); });
    expect(last).toHaveTextContent('Your app got 200 all the same, because this route only notes what is wrong.');
    expect(within(table('Query')).getByText('This field is required.')).toBeInTheDocument();
    expect(within(table('Body fields')).getByText('This is not text.')).toBeInTheDocument();
  });

  it('says that there was no call yet', async () => {
    await setup();
    expect(await screen.findByText('No request yet. Send the route, or call it from your app, and this says what was wrong or missing.')).toBeInTheDocument();
  });

  it('says that a refused call was refused, with the fields from the response', async () => {
    const body = { errors: [{ path: 'query.page', message: 'This field is required.' }] };
    await setup({ log: [entry({ status: 400, res: { headers: { 'content-type': 'application/problem+json' }, body } })] });
    const last = await screen.findByRole('region', { name: 'The last request' });
    await waitFor(() => { expect(last).toHaveTextContent('It was refused with 400.'); });
    expect(within(last).getAllByRole('listitem')).toHaveLength(1);
  });

  it('says that the last call had everything', async () => {
    await setup({ log: [entry({})] });
    await waitFor(() => { expect(screen.getByRole('region', { name: 'The last request' })).toHaveTextContent('had everything that this route asks for'); });
  });

  it('W3c-AC-3: adds a query param and a body field, and changes and removes one, and writes nothing else', async () => {
    const engine = await setup();
    await userEvent.click(screen.getByRole('button', { name: '+ Add query param' }));
    await userEvent.type(box('Query param 2 name'), 'sort');
    await userEvent.type(box('Query param 2 example'), 'price');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'word type' }), 'number');
    await userEvent.clear(box('Body field 1 example'));
    await userEvent.type(box('Body field 1 example'), '7');
    await userEvent.click(screen.getByRole('switch', { name: 'page required' }));
    await save();
    await waitFor(() => { expect(engine.puts).toHaveLength(1); });
    expect(requestOf(engine.route('search'))).toEqual({
      query: { type: 'object', properties: { page: { type: 'integer', minimum: 1 }, sort: { type: 'string', example: 'price' } } },
      body: { type: 'object', properties: { word: { type: 'number', example: 7 } }, required: ['word'] },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Remove word' }));
    await save();
    await waitFor(() => { expect(engine.puts).toHaveLength(2); });
    expect(requestOf(engine.route('search'))).not.toHaveProperty('body');
  });

  it('W3c-AC-3: says what happens to a request that breaks the rules, with the setting of the backend by name', async () => {
    const engine = await setup({ more: { invalidRequests: 'reject', invalidStatus: 422 } });
    const wrong = screen.getByRole('combobox', { name: 'When a field is wrong or missing' });
    expect(within(wrong).getAllByRole('option').map((option) => option.textContent)).toEqual(['As the backend: refuse it with 422', 'Respond as usual and note it', 'Refuse it with 422']);
    await userEvent.selectOptions(wrong, 'log');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'When a header is missing' }), 'reject');
    await userEvent.click(screen.getByRole('switch', { name: 'A body is required' }));
    await save();
    await waitFor(() => { expect(requestOf(engine.route('search'))).toMatchObject({ invalidRequests: 'log', missingHeaders: 'reject', bodyRequired: true }); });
  });

  it('W3c-AC-2: takes the whole body rule as JSON Schema, and says where a broken one breaks', async () => {
    const engine = await setup();
    await userEvent.click(screen.getByText('Edit the body rules as JSON Schema'));
    const schema = await screen.findByRole('textbox', { name: 'JSON Schema of the body' });
    fireEvent.change(schema, { target: { value: '{"type": "array",\n}' } });
    expect(screen.getByRole('alert')).toHaveTextContent('The JSON Schema of the body is not valid JSON: line 2, column 1. Remove the comma before }.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    fireEvent.change(schema, { target: { value: '{"type":"array","items":{"type":"string"}}' } });
    expect(screen.queryByRole('table', { name: 'Body fields' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Add body field' })).not.toBeInTheDocument();
    await save();
    await waitFor(() => { expect(requestOf(engine.route('search'))?.body).toEqual({ type: 'array', items: { type: 'string' } }); });
  });

  it('keeps the keyboard in the view when the save bar goes away', async () => {
    await setup();
    await userEvent.click(screen.getByRole('switch', { name: 'Needs sign-in' }));
    within(screen.getByRole('group', { name: 'Unsaved request changes' })).getByRole('button', { name: 'Save' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => { expect(screen.queryByRole('group', { name: 'Unsaved request changes' })).toBeNull(); });
    expect(screen.getByRole('tabpanel', { name: 'Rules' })).toHaveFocus();
  });

  it('makes the body fields from the example', async () => {
    const engine = await setup({ route: { ...search, request: { example: { qty: 2, note: 'x' } } } as EndpointDef });
    await userEvent.click(screen.getByRole('button', { name: 'Make the fields from the example' }));
    expect(screen.getByRole('combobox', { name: 'qty type' })).toHaveValue('number');
    await save();
    await waitFor(() => { expect(requestOf(engine.route('search'))?.body).toMatchObject({ properties: { qty: { type: 'number' }, note: { type: 'string' } } }); });
  });

  it('puts an edit on top of what was saved elsewhere in between', async () => {
    const engine = await setup();
    await userEvent.click(screen.getByRole('button', { name: '+ Add header' }));
    await userEvent.type(box('Header 1 name'), 'X-Mine');
    engine.changeOnDisk('search', (route) => ({ ...route, summary: 'By an agent' }));
    await save();
    await waitFor(() => { expect(engine.route('search')).toMatchObject({ summary: 'By an agent', request: { headers: [{ name: 'X-Mine', required: false }] } }); });
  });
});
