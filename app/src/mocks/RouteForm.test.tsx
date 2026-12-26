import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { CollectionDef, Definition, EndpointDef } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { FULL_COLLECTIONS, FULL_ROUTES, presetDefinition } from '../test/presetRoutes';
import { renderWithApi } from '../test/fakeApi';
import { routeEngine } from '../test/routeEngine';
import { ROUTE_KINDS, RouteForm, type RouteFormMode } from './RouteForm';

const collections: CollectionDef[] = [
  { name: 'notes', fields: [{ name: 'title', type: 'string' }, { name: 'kind', type: 'enum', enumValues: ['info', 'offer'] }, { name: 'read', type: 'boolean' }, { name: 'stars', type: 'number' }, { name: 'person', type: 'number' }] },
];
const rows = [{ id: 1, title: 'Hello', kind: 'offer', read: false, stars: 2, person: 1 }, { id: 2, title: 'Bye', kind: 'info', read: true, stars: 5, person: 1 }];
const definition: Definition = { name: 'shop', collections, endpoints: [{ id: 'old', type: 'static', method: 'GET', path: '/old', tags: ['Extra'] }] };

function setup(mode: RouteFormMode = { kind: 'add' }, data: Definition = definition) {
  const posts: EndpointDef[] = [];
  const onSaved = vi.fn();
  const engine = routeEngine(data, {
    'GET /data/:name': () => ({ rows, total: rows.length, skip: 0, limit: 50 }),
    'POST /endpoints': (request) => { posts.push(JSON.parse(request.body ?? '{}') as EndpointDef); return { hints: [] }; },
  });
  const { unmount } = renderWithApi(
    <ToastProvider label="Notices" dismissLabel="Dismiss">
      <RoleProvider role="owner"><RouteForm backend="/work/shop" definition={data} mode={mode} onCancel={vi.fn()} onSaved={onSaved} onOpenResponse={vi.fn()} /></RoleProvider>
    </ToastProvider>,
    engine.api,
  );
  return { ...engine, posts, onSaved, unmount };
}
const kind = (name: string) => userEvent.click(screen.getByRole('radio', { name }));
const pick = (label: string, option: string) => userEvent.selectOptions(screen.getByRole('combobox', { name: label }), option);
const tick = (name: string) => userEvent.click(screen.getByRole('checkbox', { name }));
const write = async (label: string, text: string) => {
  // A field with a list to pick from is a combobox for a screen reader.
  const box = screen.getByLabelText(label);
  await userEvent.clear(box);
  await userEvent.type(box, text);
};
const add = async (posts: readonly EndpointDef[]) => {
  await userEvent.click(screen.getByRole('button', { name: 'Add route' }));
  await waitFor(() => { expect(posts).toHaveLength(1); });
  return posts[0];
};
const preview = (): unknown => JSON.parse(screen.getByRole('region', { name: 'What your app gets' }).querySelector('pre')?.textContent ?? 'null') as unknown;
/** A fixed filter or a fixed value: its field, then its value. */
const fixed = async (add: string, name: string, value: string) => {
  await userEvent.click(screen.getByRole('button', { name: add }));
  await pick(`${add.replace('+ Add ', '').replace(/^./, (letter) => letter.toUpperCase())} 1 field`, name);
  const label = `Value of ${name}`;
  if (screen.queryByRole('combobox', { name: label }) === null) await write(label, value);
  else await pick(label, value);
};

describe('N7-AC-1: each ability of a mobile app can be made in the app, with a preview', () => {
  it('a list in pages with a cursor', async () => {
    const { posts } = setup();
    await pick('What it does', 'List records');
    await pick('Shape of the list', 'cursor');
    await waitFor(() => { expect(preview()).toEqual({ notes: rows, next: null }); });
    await write('Rows in a page', '20');
    expect(await add(posts)).toMatchObject({ action: 'list', listShape: 'cursor', defaultLimit: 20, method: 'GET', path: '/notes' });
  });

  it('the different values of a field', async () => {
    const { posts } = setup();
    await pick('What it does', 'List the different values of a field');
    await pick('Field', 'kind');
    await waitFor(() => { expect(preview()).toEqual(['info', 'offer']); });
    expect(await add(posts)).toMatchObject({ action: 'values', field: 'kind', path: '/notes/kind-list' });
  });

  it('a count under a name, of the rows that match a fixed filter', async () => {
    const { posts } = setup();
    await pick('What it does', 'Count records');
    await write('Name of the number', 'unread');
    await fixed('+ Add filter', 'read', 'false');
    await waitFor(() => { expect(preview()).toEqual({ unread: 1 }); });
    expect(await add(posts)).toMatchObject({ action: 'count', countName: 'unread', where: { read: false } });
  });

  it('a change of every matching row, that responds only with success', async () => {
    const { posts } = setup();
    await pick('What it does', 'Update every matching record');
    await fixed('+ Add fixed value', 'read', 'true');
    await waitFor(() => { expect(preview()).toEqual({ updated: 2 }); });
    await pick('What it sends back', 'success');
    expect(preview()).toEqual({ success: true });
    expect(await add(posts)).toMatchObject({ action: 'updateAll', method: 'POST', set: { read: true }, reply: 'success' });
  });

  it('a PUT that changes only the fields it gets', async () => {
    const { posts } = setup();
    await pick('What it does', 'Update a record');
    await tick('Change only the fields that the request sends');
    expect(await add(posts)).toMatchObject({ action: 'update', method: 'PUT', partial: true });
  });

  it('an update by POST, with a value that is always written', async () => {
    const { posts } = setup();
    await pick('What it does', 'Update a record');
    await fixed('+ Add fixed value', 'read', 'true');
    await pick('Method', 'POST');
    await write('Path', '/notes/:id/read');
    await waitFor(() => { expect(preview()).toMatchObject({ id: 1, read: true }); });
    expect(await add(posts)).toMatchObject({ action: 'update', method: 'POST', path: '/notes/:id/read', set: { read: true } });
    expect(posts[0]).not.toHaveProperty('partial');
  });

  it('one row for each person, without its id', async () => {
    const { posts } = setup();
    await pick('What it does', 'Get one record');
    await tick('One row for each person');
    await userEvent.click(screen.getByRole('button', { name: 'Add route' }));
    expect(screen.getByText('One row for each person needs the field that holds the id of the person.')).toBeInTheDocument();
    await pick('Whose rows', 'person');
    await waitFor(() => { expect(preview()).not.toHaveProperty('id'); });
    expect(await add(posts)).toMatchObject({ action: 'get', single: true, ownerField: 'person', auth: 'bearer', path: '/notes' });
  });

  it.each([
    ['Set a new password with a code', 'resetPassword', 'none', { success: true }],
    ['Close the account', 'deleteMe', 'bearer', { success: true }],
    ['Set or remove the profile photo', 'photo', 'bearer', expect.objectContaining({ image: '' })],
    ['Log out', 'logout', 'bearer', { success: true }],
  ])('an account step: %s', async (label, action, auth, example) => {
    const { posts } = setup();
    await kind('Sign in users');
    await pick('What it does', label);
    expect(preview()).toEqual(example);
    expect(await add(posts)).toMatchObject({ type: 'auth', action, auth });
  });

  it('a logout for whoever holds the refresh token, without a sign-in', async () => {
    const { posts } = setup();
    await kind('Sign in users');
    await pick('What it does', 'Log out');
    expect(screen.getByText(/Without a sign-in it takes a refresh token/)).toBeInTheDocument();
    await tick('Needs sign-in');
    expect(await add(posts)).toMatchObject({ action: 'logout', auth: 'none' });
  });
});

describe('W3c: the settings of a route', () => {
  it('W3c-AC-3: makes a route that captures webhooks, with its response and how many it keeps', async () => {
    const { posts } = setup();
    await kind('Capture webhooks');
    expect(screen.getByRole('combobox', { name: 'Method' })).toHaveValue('ANY');
    await write('Status', '202');
    await write('Requests to keep', '20');
    expect(await add(posts)).toMatchObject({ type: 'inbox', method: 'ANY', status: 202, keep: 20, body: { received: true } });
  });

  it.each(ROUTE_KINDS.map(({ value, label }) => [label, value] as const))('W3c-AC-3: makes a route of the kind "%s"', async (label, type) => {
    const { posts } = setup();
    await kind(label);
    await write('Path', '/made');
    if (type === 'handler') await write('File name', 'handlers/made.js');
    expect(await add(posts)).toMatchObject({ type, path: '/made' });
  });

  it('puts a route in a folder that is there, and gives it more paths', async () => {
    const { posts } = setup();
    expect([...document.querySelectorAll('datalist option')].map((option) => option.getAttribute('value'))).toContain('Extra');
    await write('Folder', 'Extra');
    await userEvent.type(screen.getByRole('textbox', { name: 'More paths' }), '/n');
    expect(await add(posts)).toMatchObject({ tags: ['Extra'], aliases: ['/n'] });
  });

  it('shows the fields of the kind and of its action only', async () => {
    setup();
    expect(screen.getByRole('combobox', { name: 'Shape of the list' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'What it sends back' })).toBeNull();
    await pick('What it does', 'Delete a record');
    expect(screen.queryByRole('combobox', { name: 'Shape of the list' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Add isDeleted and deletedOn to the response' })).toBeChecked();
    await kind('Run code');
    expect(screen.queryByRole('combobox', { name: 'What it does' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'File name' })).toBeInTheDocument();
    expect(screen.getByText(/code that runs on this computer/)).toBeInTheDocument();
  });

  it('says that the response of a fixed route is in Mock response, and does not edit it twice', () => {
    setup({ kind: 'edit', endpoint: { id: 'old', type: 'static', method: 'GET', path: '/old', status: 200, body: { a: 1 } } });
    expect(screen.queryByRole('textbox', { name: 'Status' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Scenarios' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Open Mock response' })).toBeInTheDocument();
  });

  it('writes what the app shows on top of the file as it is now', async () => {
    const engine = setup({ kind: 'edit', endpoint: definition.endpoints?.[0] as EndpointDef });
    engine.changeOnDisk('old', (route) => ({ ...route, status: 204 }) as EndpointDef);
    await write('Note', 'Mine');
    await userEvent.click(screen.getByRole('button', { name: 'Save route' }));
    await waitFor(() => { expect(engine.route('old')).toEqual({ id: 'old', type: 'static', method: 'GET', path: '/old', tags: ['Extra'], summary: 'Mine', status: 204 }); });
  });

  it.each(FULL_ROUTES.map((route) => [route.id, route] as const))('has a field for every setting and saves the route as it was: %s', async (id, route) => {
    const engine = setup({ kind: 'edit', endpoint: route }, { name: 'x', collections: FULL_COLLECTIONS, endpoints: [route] });
    // An edit and its opposite: the route goes through the form, and nothing is left to write.
    await userEvent.type(screen.getByRole('textbox', { name: 'Path' }), 'x{Backspace}');
    await userEvent.click(screen.getByRole('button', { name: 'Save route' }));
    await waitFor(() => { expect(engine.api.admin).toHaveBeenCalled(); });
    expect(engine.puts).toEqual([]);
    expect(JSON.stringify(engine.route(id))).toBe(JSON.stringify(route));
  });

  it('opens and saves every route of the preset for a mobile app byte for byte', async () => {
    const preset = await presetDefinition('mobile-app');
    for (const route of preset.endpoints ?? []) {
      const engine = setup({ kind: 'edit', endpoint: route }, preset);
      await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'x');
      await userEvent.click(screen.getByRole('button', { name: 'Save route' }));
      await waitFor(() => { expect(engine.onSaved).toHaveBeenCalled(); });
      const { summary, ...rest } = engine.puts[0] as EndpointDef;
      expect(summary).toBe(`${route.summary ?? ''}x`);
      expect(JSON.stringify({ ...rest })).toBe(JSON.stringify({ ...route, summary: undefined }));
      engine.unmount();
    }
  }, 60_000);
});
