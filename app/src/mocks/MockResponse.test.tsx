import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Role } from '../api/team';
import type { Definition, EndpointDef } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { renderWithApi, RUNNING, type RouteHandler } from '../test/fakeApi';
import { routeEngine } from '../test/routeEngine';
import { MocksScreen } from './MocksScreen';

const checkout: EndpointDef = {
  id: 'checkout', type: 'static', method: 'GET', path: '/checkout', status: 201, body: { ok: true },
  scenarios: { declined: { status: 402, body: { error: 'card' }, description: 'From the bank' }, late: { delayMs: 9, then: { after: 1, scenario: 'declined' } } },
};

interface Options { route?: Partial<EndpointDef> | undefined; role?: Role; definition?: Partial<Definition>; routes?: Record<string, RouteHandler>; onOpenTable?: (table: string) => void }
async function setup({ route = {}, role = 'owner', definition = {}, routes = {}, onOpenTable = vi.fn() }: Options = {}) {
  const engine = routeEngine({ name: 'shop', endpoints: [{ ...checkout, ...route } as EndpointDef], ...definition }, routes);
  renderWithApi(
    <RoleProvider role={role}>
      <ToastProvider label="Notices" dismissLabel="Dismiss">
        <MocksScreen backend={RUNNING} onOpenTable={onOpenTable} />
      </ToastProvider>
    </RoleProvider>,
    engine.api,
  );
  await userEvent.click(await screen.findByRole('tab', { name: /^Mock response/ }));
  return engine;
}
const editor = () => screen.findByRole('group', { name: 'Mock response' });
const choose = async (name: string) => { await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Response to edit' }), name); };
const body = () => screen.findByRole('textbox', { name: 'Response body' });
const write = async (text: string) => { fireEvent.change(await body(), { target: { value: text } }); };
const state = () => screen.getByRole('status', { name: 'State of this response' });
const save = () => screen.getByRole('button', { name: 'Save' });
const more = async (item: string) => {
  fireEvent.click(await within(await editor()).findByRole('button', { name: /^More for/ }));
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
};
const undo = async (message: RegExp) => {
  const toast = await waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('.md-toast')].find((item) => message.test(item.textContent));
    if (found === undefined) throw new Error(`No message matches ${String(message)}.`);
    return found;
  });
  fireEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
};

describe('W3c: the mock response', () => {
  it('W3c-AC-2: an invalid JSON cannot be saved, and the message says where it breaks', async () => {
    const engine = await setup();
    expect(await body()).toHaveValue('{\n  "ok": true\n}');
    expect(state()).toHaveTextContent('Saved');
    await write('{\n  "ok": true,\n}');
    expect(state()).toHaveTextContent('Invalid JSON: line 3, column 1. Remove the comma before }.');
    expect(save()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Test draft' })).toBeDisabled();
    await write('{ "ok": false }');
    expect(state()).toHaveTextContent('Unsaved draft');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('checkout')).toEqual({ ...checkout, body: { ok: false } }); });
    await waitFor(() => { expect(state()).toHaveTextContent('Saved'); });
  });

  it.each(['Save', 'Reset'])('keeps the keyboard in the view after %s, which has nothing more to do then', async (name) => {
    await setup();
    await write('{ "ok": false }');
    screen.getByRole('button', { name }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => { expect(state()).toHaveTextContent('Saved'); });
    expect(screen.getByRole('tabpanel', { name: 'Mock response' })).toHaveFocus();
  });

  it('follows a choice in Active response, and the list edits another one without changing what the app gets', async () => {
    const engine = await setup();
    fireEvent.click(await screen.findByRole('radio', { name: '402 declined' }));
    await waitFor(async () => { expect(await body()).toHaveValue('{\n  "error": "card"\n}'); });
    expect(screen.getByText('From the bank')).toBeInTheDocument();
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'declined' }); });
    await choose('Normal');
    expect(await body()).toHaveValue('{\n  "ok": true\n}');
    expect(engine.active).toEqual({ checkout: 'declined' });
  });

  it('keeps the draft of one response while another is chosen, edited and saved', async () => {
    const engine = await setup();
    await write('{ "ok": ');
    fireEvent.click(await screen.findByRole('radio', { name: '402 declined' }));
    await waitFor(async () => { expect(await body()).toHaveValue('{\n  "error": "card"\n}'); });
    await write('{ "error": 2 }');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('checkout')?.scenarios?.declined).toEqual({ status: 402, body: { error: 2 }, description: 'From the bank' }); });
    expect(engine.route('checkout')).toMatchObject({ body: { ok: true } });
    await choose('Normal, not saved');
    expect(await body()).toHaveValue('{ "ok": ');
  });

  it('saves on top of what somebody else saved in the meantime', async () => {
    const engine = await setup();
    await write('{ "ok": 1 }');
    engine.changeOnDisk('checkout', (route) => ({ ...route, summary: 'From an editor', scenarios: { ...route.scenarios, extra: { status: 418 } } }));
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('checkout')).toEqual({ ...checkout, body: { ok: 1 }, summary: 'From an editor', scenarios: { ...checkout.scenarios, extra: { status: 418 } } }); });
  });

  it('says that a built-in response becomes the route\'s own, before the first save makes it so', async () => {
    const engine = await setup();
    await choose('Server error');
    expect(state()).toHaveTextContent('Built in. The first save makes it this route\'s own.');
    expect((await body() as HTMLTextAreaElement).value).toContain('"title": "Internal Server Error"');
    expect(save()).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Status' }), { target: { value: '502' } });
    await userEvent.click(save());
    // The example was not touched, so it is not saved as a body.
    await waitFor(() => { expect(engine.route('checkout')?.scenarios).toEqual({ ...checkout.scenarios, serverError: { status: 502 } }); });
    expect(await screen.findByRole('radio', { name: '502 Server error' })).toBeInTheDocument();
    await write('{ "down": true }');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('checkout')?.scenarios?.serverError).toEqual({ status: 502, body: { down: true } }); });
  });

  it('resets one response, with Undo', async () => {
    await setup();
    await write('{ "mine": 1 }');
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(await body()).toHaveValue('{\n  "ok": true\n}');
    await undo(/Normal is as it was saved/);
    expect(await body()).toHaveValue('{ "mine": 1 }');
  });

  it('formats the text', async () => {
    await setup();
    await write('{"a":1}');
    await userEvent.click(screen.getByRole('button', { name: 'Format' }));
    expect(await body()).toHaveValue('{\n  "a": 1\n}');
  });

  it('tests the draft once without saving it', async () => {
    const engine = await setup();
    await choose('declined');
    await write('{ "draft": true }');
    await userEvent.click(screen.getByRole('button', { name: 'Test draft' }));
    await waitFor(() => { expect(engine.drafts).toEqual([{ endpointId: 'checkout', name: 'declined', scenario: { status: 402, body: { draft: true }, description: 'From the bank' } }]); });
    expect(await screen.findByText('402 Payment Required')).toBeInTheDocument();
    expect(engine.puts).toEqual([]);
    expect(state()).toHaveTextContent('Unsaved draft');
  });

  it('edits status, delay, headers, conditions and what happens after', async () => {
    const engine = await setup();
    await choose('declined');
    fireEvent.change(await screen.findByRole('textbox', { name: 'Status' }), { target: { value: '409' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Delay in ms' }), { target: { value: '250' } });
    await userEvent.click(screen.getByRole('button', { name: 'Conditions: none' }));
    await userEvent.click(screen.getByRole('button', { name: '+ Add condition · all rows must match' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Condition 1 name' }), { target: { value: 'x-card' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Condition 1 value' }), { target: { value: '0' } });
    await userEvent.click(screen.getByRole('button', { name: 'After this: stays' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'After this response' }), 'after');
    fireEvent.change(screen.getByRole('textbox', { name: 'Requests before the next response' }), { target: { value: '3' } });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Next response' }), 'Not found');
    expect(screen.getByRole('button', { name: 'After this: 3 requests, then Not found' })).toBeInTheDocument();
    await userEvent.click(save());
    await waitFor(() => {
      expect(engine.route('checkout')?.scenarios?.declined).toEqual({
        status: 409, body: { error: 'card' }, description: 'From the bank', delayMs: 250,
        when: [{ part: 'header', name: 'x-card', test: 'equals', value: '0' }], then: { after: 3, scenario: 'notFound' },
      });
    });
  });

  it('says what is wrong beside a field, and does not save it', async () => {
    await setup();
    await choose('declined');
    fireEvent.change(await screen.findByRole('textbox', { name: 'Status' }), { target: { value: '99' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('The status is a number from 100 to 599.');
    expect(save()).toBeDisabled();
  });

  it('renames a response, also where another one hands over to it and where it is active', async () => {
    const engine = await setup();
    fireEvent.click(await screen.findByRole('radio', { name: '402 declined' }));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'declined' }); });
    await more('Rename');
    fireEvent.change(await screen.findByRole('textbox', { name: 'Name of this response' }), { target: { value: 'refused' } });
    await userEvent.click(save());
    await waitFor(() => { expect(Object.keys(engine.route('checkout')?.scenarios ?? {})).toEqual(['refused', 'late']); });
    expect(engine.route('checkout')?.scenarios?.late).toEqual({ delayMs: 9, then: { after: 1, scenario: 'refused' } });
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'refused' }); });
    expect(await screen.findByRole('radio', { name: '402 refused' })).toBeChecked();
  });

  it('deletes the active response: the app gets Normal, and Undo puts everything back', async () => {
    const engine = await setup();
    fireEvent.click(await screen.findByRole('radio', { name: '402 declined' }));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'declined' }); });
    await write('{ "waits": 1 }');
    await more('Delete');
    await waitFor(() => { expect(engine.route('checkout')?.scenarios).toEqual({ late: { delayMs: 9, then: { after: 1 } } }); });
    await waitFor(() => { expect(engine.active).toEqual({}); });
    await undo(/Deleted declined\. Your app gets Normal\./);
    await waitFor(() => { expect(JSON.stringify(engine.route('checkout'))).toBe(JSON.stringify(checkout)); });
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'declined' }); });
    await waitFor(async () => { expect(await body()).toHaveValue('{ "waits": 1 }'); });
  });

  it('moves a response earlier, because the first one whose conditions fit is sent', async () => {
    const engine = await setup();
    await choose('late');
    await more('Move earlier');
    await waitFor(() => { expect(Object.keys(engine.route('checkout')?.scenarios ?? {})).toEqual(['late', 'declined']); });
    await undo(/late is number 1 of 2/);
    await waitFor(() => { expect(Object.keys(engine.route('checkout')?.scenarios ?? {})).toEqual(['declined', 'late']); });
  });

  it('starts a new response, and Save and use gives it to the app', async () => {
    const engine = await setup();
    fireEvent.click(await screen.findByRole('button', { name: 'New response' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Unavailable · 503' }));
    expect(state()).toHaveTextContent('Unsaved draft');
    await userEvent.click(screen.getByRole('button', { name: 'Save and use' }));
    await waitFor(() => { expect(engine.active).toEqual({ checkout: 'unavailable' }); });
    expect(engine.route('checkout')?.scenarios).toEqual({ ...checkout.scenarios, unavailable: { status: 503 } });
  });

  it('says before the save that a new response joins the ones sent in turn', async () => {
    await setup({ route: { rotation: 'sequential' } });
    await choose('Not found');
    fireEvent.change(await screen.findByRole('textbox', { name: 'Status' }), { target: { value: '410' } });
    expect(screen.getByText(/This route sends its own responses in turn\. After the save, this one is one of them\./)).toBeInTheDocument();
  });

  it('a response with only a delay sends the body of Normal, and an empty body is allowed', async () => {
    const engine = await setup();
    await choose('late');
    const kind = await screen.findByRole('combobox', { name: 'What it sends' });
    expect(kind).toHaveValue('normal');
    await userEvent.selectOptions(kind, 'none');
    fireEvent.change(screen.getByRole('textbox', { name: 'Status' }), { target: { value: '204' } });
    expect(await body()).toHaveValue('');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('checkout')?.scenarios?.late).toEqual({ delayMs: 9, then: { after: 1, scenario: 'declined' }, status: 204 }); });
    await choose('Normal');
    await write('');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('checkout')).not.toHaveProperty('body'); });
  });

  it('says when Normal comes from a table, shows an example and opens the table', async () => {
    const onOpenTable = vi.fn();
    const rows = [{ id: 1, title: 'Tea', secret: 'x' }];
    await setup({
      route: { type: 'crud', path: '/drinks', collection: 'drinks', action: 'list', hiddenFields: ['secret'] } as Partial<EndpointDef>,
      definition: { collections: [{ name: 'drinks', fields: [{ name: 'title', type: 'string' }] }] as Definition['collections'], responses: { success: { data: '{{body}}' } } },
      routes: { 'GET /data/:name': () => ({ rows, total: 1 }) },
      onOpenTable,
    });
    expect(await screen.findByText(/This comes from the table drinks/)).toBeInTheDocument();
    await waitFor(async () => { expect(JSON.parse((await body() as HTMLTextAreaElement).value)).toEqual({ data: { drinks: [{ id: 1, title: 'Tea' }], total: 1, skip: 0, limit: 1 } }); });
    expect(await body()).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open the table drinks' }));
    expect(onOpenTable).toHaveBeenCalledWith('drinks');
    // The example is a good start for a response of your own.
    await userEvent.click(screen.getByRole('button', { name: 'Use as a new response' }));
    expect(state()).toHaveTextContent('Unsaved draft');
    expect(await body()).not.toHaveAttribute('readonly');
  });

  it('says when Normal comes from code or the sign-in', async () => {
    await setup({ route: { type: 'handler', file: 'handlers/a.js' } as Partial<EndpointDef> });
    expect(await screen.findByText(/This comes from the code in handlers\/a\.js/)).toBeInTheDocument();
    expect(screen.getByText(/Send the route once to see an example/)).toBeInTheDocument();
  });

  it('edits what a captured webhook gets back', async () => {
    const engine = await setup({ route: { type: 'inbox', method: 'ANY', status: 200, body: undefined, scenarios: undefined } as unknown as Partial<EndpointDef>, routes: { 'GET /inbox': () => ({ entries: [] }) } });
    expect(await body()).toHaveValue('');
    expect(screen.getByText(/An empty body sends/)).toHaveTextContent('{"received":true}');
    fireEvent.change(screen.getByRole('textbox', { name: 'Status' }), { target: { value: '202' } });
    await write('{ "thanks": 1 }');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('checkout')).toMatchObject({ type: 'inbox', status: 202, body: { thanks: 1 } }); });
  });

  it('puts a template of the backend into the body', async () => {
    await setup({ definition: { responseTemplates: { page: { body: {} } } } });
    fireEvent.click(await screen.findByRole('button', { name: 'Use template' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'page' }));
    expect(JSON.parse((await body() as HTMLTextAreaElement).value)).toEqual({ template: 'page', with: {} });
  });

  it('lets a viewer read every response and change none', async () => {
    await setup({ role: 'viewer' });
    await choose('declined');
    expect(await body()).toHaveAttribute('readonly');
    expect(screen.getByRole('textbox', { name: 'Status' })).toHaveAttribute('readonly');
    expect(within(await editor()).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(within(await editor()).queryByRole('button', { name: /^More for/ })).not.toBeInTheDocument();
  });
});
