import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Role } from '../api/team';
import type { EndpointDef, HttpReply } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { renderWithApi, RUNNING, type RouteHandler } from '../test/fakeApi';
import { routeEngine } from '../test/routeEngine';
import { MocksScreen } from './MocksScreen';

const photo: EndpointDef = { id: 'photo', type: 'static', method: 'GET', path: '/photo', status: 200, body: { ok: true }, scenarios: { gone: { status: 410, body: { error: 'gone' } } } };

interface Options { route?: Partial<EndpointDef>; role?: Role; routes?: Record<string, RouteHandler>; sends?: Partial<HttpReply> }
async function setup({ route = {}, role = 'owner', routes = {}, sends }: Options = {}) {
  const engine = routeEngine({ name: 'shop', endpoints: [{ ...photo, ...route } as EndpointDef] }, routes);
  if (sends !== undefined) engine.api.tryIt = vi.fn(() => Promise.resolve({ status: 200, body: '', ms: 3, contentType: null, ...sends }));
  renderWithApi(
    <RoleProvider role={role}>
      <ToastProvider label="Notices" dismissLabel="Dismiss">
        <MocksScreen backend={RUNNING} onOpenTable={vi.fn()} />
      </ToastProvider>
    </RoleProvider>,
    engine.api,
  );
  await userEvent.click(await screen.findByRole('tab', { name: /^Mock response/ }));
  return engine;
}
const withFile = (file: object) => ({ route: { body: undefined, file } as Partial<EndpointDef> });
const kind = () => screen.findByRole('combobox', { name: 'What it sends' });
const send = async (what: string) => { await userEvent.selectOptions(await kind(), what); };
const field = (name: string) => screen.getByLabelText(name);
const write = (name: string, value: string) => { fireEvent.change(field(name), { target: { value } }); };
const save = () => screen.getByRole('button', { name: 'Save' });
const preview = () => screen.findByRole('group', { name: 'Preview' });
const more = () => screen.getByText('More options').closest('details') as HTMLDetailsElement;
const saved = (engine: Awaited<ReturnType<typeof setup>>) => engine.route('photo') as unknown as Record<string, unknown>;

describe('X2-AC-1: an image or a document in Mock response', () => {
  it('X2-AC-1: choosing an image is enough: it shows, and it is saved in place of the JSON', async () => {
    const engine = await setup();
    await send('An image');
    expect(await within(await preview()).findByRole('img', { name: 'Preview of image.png' })).toHaveAttribute('src', 'data:image/png;base64,QUJD');
    expect(await preview()).toHaveTextContent('PNG image, 800 × 600');
    expect(await preview()).toHaveTextContent('2.0 KB');
    expect(screen.queryByRole('textbox', { name: 'Response body' })).toBeNull();
    await userEvent.click(save());
    await waitFor(() => { expect(saved(engine)).toEqual({ ...photo, body: undefined, file: { format: 'png' } }); });
  });

  it('X2-AC-1: a document with its pages and words, as the name, type, pages and size', async () => {
    const engine = await setup();
    await send('A document');
    expect(field('Format')).toHaveValue('pdf');
    write('Pages', '3');
    write('Words', 'Order 7\nTotal: 28.00');
    await waitFor(async () => { expect(await preview()).toHaveTextContent('PDF document, 1 page'); });
    expect(await preview()).toHaveTextContent('document.pdf');
    expect(within(await preview()).queryByRole('img')).toBeNull();
    await userEvent.click(save());
    await waitFor(() => { expect(saved(engine).file).toEqual({ format: 'pdf', pages: 3, text: 'Order 7\nTotal: 28.00' }); });
  });

  it('X2-AC-1: every other field is under More options, and only those of the format', async () => {
    const engine = await setup();
    await send('An image');
    expect(more().open).toBe(false);
    more().open = true;
    fireEvent(more(), new Event('toggle'));
    await userEvent.selectOptions(field('Look'), 'initials');
    write('Colour', '#112233');
    write('Second colour', '#445566');
    write('Colour of the words', '#ffffff');
    write('Exact size in bytes', '{{query.bytes}}');
    write('File name', 'mona');
    await userEvent.click(field('A new one for each request'));
    await userEvent.click(field('Save it as a file, do not show it'));
    expect(screen.queryByLabelText('Paper')).toBeNull();
    await userEvent.click(save());
    await waitFor(() => { expect(saved(engine).file).toEqual({ format: 'png', style: 'initials', colors: ['#112233', '#445566'], textColor: '#ffffff', bytes: '{{query.bytes}}', random: 'each-request', name: 'mona', download: true }); });
    await userEvent.selectOptions(field('Format'), 'jpeg');
    expect(field('Look')).toHaveValue('initials');
    await send('A document');
    expect(screen.queryByLabelText('Look')).toBeNull();
    await userEvent.selectOptions(field('Paper'), 'letter');
    write('Title', 'Invoice');
    await userEvent.click(field('Wider than high'));
    await userEvent.click(save());
    await waitFor(() => { expect(saved(engine).file).toMatchObject({ format: 'pdf', paper: 'letter', title: 'Invoice', sideways: true }); });
    expect(saved(engine).file).not.toHaveProperty('style');
  });

  it('X2-AC-1: a table has rows, and its words are its columns', async () => {
    const engine = await setup();
    await send('A document');
    await userEvent.selectOptions(field('Format'), 'csv');
    expect(screen.queryByLabelText('Pages')).toBeNull();
    write('Rows', '20');
    write('Columns and rows', 'id,name\n1,Mona');
    await userEvent.click(save());
    await waitFor(() => { expect(saved(engine).file).toEqual({ format: 'csv', rows: 20, text: 'id,name\n1,Mona' }); });
  });

  it('X2-AC-1: another response of the route sends one too, and goes back to JSON', async () => {
    const engine = await setup();
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Response to edit' }), 'gone');
    await send('An image');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('photo')?.scenarios?.gone).toEqual({ status: 410, file: { format: 'png' } }); });
    await send('The JSON below');
    expect(await screen.findByRole('textbox', { name: 'Response body' })).toHaveValue('{}');
    await userEvent.click(save());
    await waitFor(() => { expect(engine.route('photo')?.scenarios?.gone).toEqual({ status: 410, body: {} }); });
  });

  it('X2-AC-1: looking at Image and going back is no edit', async () => {
    await setup();
    await send('A document');
    expect(screen.getByRole('status', { name: 'State of this response' })).toHaveTextContent('Unsaved draft');
    await send('The JSON below');
    expect(await screen.findByRole('textbox', { name: 'Response body' })).toHaveValue('{\n  "ok": true\n}');
    expect(screen.getByRole('status', { name: 'State of this response' })).toHaveTextContent('Saved');
  });

  it('X2-AC-1: opens what a person wrote, with More options open when it has some, and keeps it', async () => {
    const file = { text: '{{query.name}}', style: 'initials', height: 256, width: '{{query.w}}', format: 'png' };
    const engine = await setup(withFile(file));
    expect(await kind()).toHaveDisplayValue('An image');
    expect(field('Width')).toHaveValue('{{query.w}}');
    expect(field('Name of the person')).toHaveValue('{{query.name}}');
    expect(more().open).toBe(true);
    write('Height', '300');
    await userEvent.click(save());
    await waitFor(() => { expect(JSON.stringify(saved(engine).file)).toBe(JSON.stringify({ ...file, height: 300 })); });
  });

  it('X2-AC-1: Test draft asks for the file that is not saved', async () => {
    const engine = await setup();
    await send('An image');
    await userEvent.click(screen.getByRole('button', { name: 'Test draft' }));
    await waitFor(() => { expect(engine.drafts).toEqual([{ endpointId: 'photo', name: 'Normal', scenario: { status: 200, file: { format: 'png' } } }]); });
    expect(saved(engine)).toEqual(photo);
  });

  it('X2-AC-1: the preview is asked for the address that Send uses', async () => {
    const asked: unknown[] = [];
    await setup({ routes: { 'POST /files/preview': (sent) => { asked.push(JSON.parse(sent.body ?? '{}')); return { problems: [], file: { name: 'image.png', contentType: 'image/png', size: 1 } }; } } });
    await send('An image');
    await waitFor(() => { expect(asked).toEqual([{ endpointId: 'photo', method: 'GET', path: '/photo', file: { format: 'png' } }]); });
  });

  it('X2-AC-1: Normal of a table route comes from its table, so it has no such choice, but its other responses have', async () => {
    await setup({ route: { type: 'crud', collection: 'photos', action: 'list', body: undefined } as Partial<EndpointDef>, routes: { 'GET /data/:name': () => ({ rows: [], total: 0 }) } });
    await screen.findByRole('combobox', { name: 'Response to edit' });
    expect(screen.queryByRole('combobox', { name: 'What it sends' })).toBeNull();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Response to edit' }), 'gone');
    await send('An image');
    expect(await within(await preview()).findByRole('img')).toBeInTheDocument();
  });

  it('X2-AC-1: the body of Normal shows as the file it is', async () => {
    await setup({ route: { body: undefined, file: { format: 'png' }, scenarios: { late: { delayMs: 9 } } } as Partial<EndpointDef> });
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Response to edit' }), 'late');
    expect(await kind()).toHaveDisplayValue('The body of Normal');
    expect(await within(await preview()).findByRole('img')).toBeInTheDocument();
    expect(screen.queryByLabelText('Format')).toBeNull();
  });

  it('X2-AC-1: a person who may only look sees the values and the preview', async () => {
    await setup({ ...withFile({ format: 'pdf', pages: 2 }), role: 'viewer' });
    expect(await kind()).toBeDisabled();
    expect(field('Format')).toBeDisabled();
    expect(field('Pages')).toHaveAttribute('readonly');
    expect(await preview()).toHaveTextContent('document.pdf');
  });
});

it('X2-AC-1: Settings says that the route sends a file, and not that it has no body', async () => {
  await setup(withFile({ format: 'png' }));
  await userEvent.click(await screen.findByRole('tab', { name: /^Settings/ }));
  expect(await screen.findByRole('region', { name: 'What your app gets' })).toHaveTextContent('An image that the backend makes. Mock response shows it.');
});

describe('X2-AC-2: a wrong value says what is wrong beside its field', () => {
  it('X2-AC-2: the field is marked, has the reason, and nothing is saved', async () => {
    await setup();
    await send('An image');
    write('Width', '9000');
    expect(field('Width')).toHaveAccessibleDescription(/whole number from 1 to 8,000/);
    expect(field('Width')).toBeInvalid();
    expect(save()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Test draft' })).toBeDisabled();
    write('Width', '900');
    expect(field('Width')).toBeValid();
    expect(save()).toBeEnabled();
  });

  it('X2-AC-2: a wrong value under More options opens it', async () => {
    await setup(withFile({ format: 'png', colors: ['#112233'] }));
    await kind();
    more().open = false;
    fireEvent(more(), new Event('toggle'));
    write('Colour', 'red');
    expect(more().open).toBe(true);
    expect(field('Colour')).toHaveAccessibleDescription(/#336699/);
  });

  it('X2-AC-2: what only the backend knows shows beside its field too', async () => {
    await setup({ routes: { 'POST /files/preview': () => ({ problems: [{ field: 'text', message: 'A png image cannot draw "س".' }] }) } });
    await send('An image');
    write('Words', 'س');
    await waitFor(() => { expect(field('Words')).toHaveAccessibleDescription(/cannot draw/); });
  });

  it('X2-AC-2: a status without content says so', async () => {
    await setup();
    await send('An image');
    write('Status', '204');
    expect(screen.getByRole('alert')).toHaveTextContent('A 204 response has no content');
  });

  it('X2-AC-2: a backend that cannot be asked says that there is no preview, and the fields still work', async () => {
    await setup({ routes: { 'POST /files/preview': () => ({ status: 404, body: '{"detail":"Not found."}', ms: 1, contentType: 'application/json' }) } });
    await send('An image');
    expect(await preview()).toHaveTextContent('No preview');
    await waitFor(async () => { expect(await preview()).toHaveTextContent('Not found.'); }, { timeout: 5000 });
    expect(save()).toBeEnabled();
  });
});

describe('X2-AC-3: with the keyboard', () => {
  it('X2-AC-3: the choice keeps the focus, and Tab goes from field to field', async () => {
    await setup();
    const choice = await kind();
    choice.focus();
    await userEvent.selectOptions(choice, 'An image');
    expect(await kind()).toHaveFocus();
    const order = ['Format', 'Width', 'Height', 'Words'];
    field('Format').focus();
    for (const name of order) {
      expect(field(name)).toHaveFocus();
      await userEvent.tab();
      // The question mark beside a label is a stop of its own.
      while (document.activeElement?.tagName === 'BUTTON') await userEvent.tab();
    }
    expect(document.activeElement).toHaveTextContent('More options');
  });
});

describe('X2-AC-1: the file as the last response', () => {
  const press = async () => { await userEvent.click(await screen.findByRole('button', { name: 'Send' })); };
  const last = () => screen.findByRole('region', { name: 'Last response' });

  it('X2-AC-1: a picture shows as a picture', async () => {
    await setup({ sends: { contentType: 'image/png', file: { name: 'red.png', size: 5000, base64: 'QUJD' } } });
    await press();
    expect(await within(await last()).findByRole('img', { name: 'red.png' })).toHaveAttribute('src', 'data:image/png;base64,QUJD');
    expect(await last()).toHaveTextContent('PNG image');
    expect(await last()).toHaveTextContent('4.9 KB');
  });

  it('X2-AC-1: a document says its name, type and size', async () => {
    await setup({ sends: { contentType: 'application/pdf', file: { name: 'invoice.pdf', size: 50_000_000 } } });
    await press();
    await waitFor(async () => { expect(await last()).toHaveTextContent('invoice.pdf'); });
    expect(await last()).toHaveTextContent('PDF document');
    expect(await last()).toHaveTextContent('48 MB');
    expect(await last()).not.toHaveTextContent('no body');
  });

  it('X2-AC-1: a table shows its text below its name', async () => {
    await setup({ sends: { contentType: 'text/csv; charset=utf-8', body: 'id\r\n1\r\n', file: { name: 'rows.csv', size: 7 } } });
    await press();
    await waitFor(async () => { expect(await last()).toHaveTextContent('rows.csv'); });
    expect(within(await last()).getByRole('region', { name: 'Response body' })).toHaveTextContent('id 1');
  });

  it('X2-AC-1: a file has no Save as response, because a response keeps JSON', async () => {
    await setup({ sends: { contentType: 'image/png', file: { name: 'red.png', size: 5000, base64: 'QUJD' } } });
    await press();
    fireEvent.click(await within(await last()).findByRole('button', { name: 'More for this response' }));
    expect(await screen.findByRole('menuitem', { name: 'Copy as cURL' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Save as response/ })).toBeNull();
  });
});
