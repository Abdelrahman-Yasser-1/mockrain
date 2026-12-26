import { describe, expect, it } from 'vitest';

import type { CollectionDef } from '../api/types';
import { blankForm, blankFixed, endpointFrom, follow, problemsOf, type EndpointForm } from './endpointForm';

const collections: CollectionDef[] = [{ name: 'notes', fields: [{ name: 'title', type: 'string' }, { name: 'read', type: 'boolean' }, { name: 'stars', type: 'number' }, { name: 'person', type: 'number' }] }];
const crud = (patch: Partial<EndpointForm>): EndpointForm => follow(blankForm('crud', collections), { collection: 'notes', ...patch });
const made = (form: EndpointForm) => {
  expect(problemsOf(form)).toEqual([]);
  return endpointFrom(form, 'x');
};
const fields = (form: EndpointForm) => problemsOf(form).map((item) => item.field);

describe('N7-AC-1: the form writes each ability of a mobile app', () => {
  it('a list with a cursor, and its page size', () => {
    expect(made(crud({ listShape: 'cursor', limits: { defaultLimit: '20' } }))).toMatchObject({ action: 'list', listShape: 'cursor', defaultLimit: 20 });
    expect(fields(crud({ listShape: 'cursor', limits: { defaultLimit: '500' } }))).toEqual(['limits.defaultLimit']);
  });
  it('the different values of a field', () => {
    expect(made(crud({ crudAction: 'values', field: 'title' }))).toMatchObject({ action: 'values', field: 'title', method: 'GET', path: '/notes/title-list' });
    expect(fields(crud({ crudAction: 'values' }))).toEqual(['field']);
  });
  it('a count with a name and a fixed filter', () => {
    const where = [{ ...blankFixed(), field: 'read', kind: 'boolean' as const, value: 'false' }];
    expect(made(crud({ crudAction: 'count', countName: 'unread', where }))).toMatchObject({ action: 'count', countName: 'unread', where: { read: false }, path: '/notes/count' });
    expect(fields(crud({ crudAction: 'count', countName: 'Un read' }))).toEqual(['countName']);
  });
  it('a change of every matching row', () => {
    const set = [{ ...blankFixed(), field: 'read', kind: 'boolean' as const, value: 'true' }];
    expect(made(crud({ crudAction: 'updateAll', set, reply: 'success' }))).toMatchObject({ action: 'updateAll', method: 'POST', path: '/notes/update-all', set: { read: true }, reply: 'success' });
  });
  it('a PUT that changes only the fields it gets', () => {
    const form = crud({ crudAction: 'update', partial: true });
    expect(made(form)).toMatchObject({ method: 'PUT', partial: true });
    // PATCH and POST always do, and the engine refuses the setting there.
    expect(made({ ...form, method: 'POST' })).not.toHaveProperty('partial');
  });
  it('an update by POST with values that are always written', () => {
    const set = [
      { ...blankFixed(), field: 'read', kind: 'boolean' as const, value: 'true' },
      { ...blankFixed(), field: 'stars', kind: 'number' as const, value: '5' },
      { ...blankFixed(), field: 'title', empty: true },
    ];
    expect(made({ ...crud({ crudAction: 'update', set }), method: 'POST', path: '/notes/:id/read' })).toMatchObject({ method: 'POST', set: { read: true, stars: 5, title: null } });
    expect(fields(crud({ crudAction: 'update', set: [{ ...blankFixed(), field: 'stars', kind: 'number', value: 'five' }] }))).toEqual(['set']);
    expect(fields(crud({ crudAction: 'update', set: [blankFixed()] }))).toEqual(['set']);
  });
  it('one row for each person', () => {
    const form = crud({ crudAction: 'get', single: true, ownerField: 'person', auth: 'bearer' });
    expect(made(form)).toMatchObject({ single: true, ownerField: 'person', auth: 'bearer', path: '/notes' });
    expect(fields({ ...form, ownerField: '' })).toEqual(['ownerField']);
  });
  it('a write that responds only with success', () => {
    expect(made(crud({ crudAction: 'create', reply: 'success' }))).toMatchObject({ reply: 'success' });
    // A setting of another action is not written.
    expect(made(crud({ crudAction: 'list', reply: 'success', field: 'title', countName: 'n', single: true, set: [{ ...blankFixed(), field: 'title', value: 'a' }] }))).toEqual(
      made(crud({ crudAction: 'list' })),
    );
  });
  it.each([
    ['resetPassword', 'POST', '/auth/reset-password', 'none'],
    ['deleteMe', 'POST', '/auth/delete-account', 'bearer'],
    ['photo', 'PUT', '/auth/me/photo', 'bearer'],
  ])('the account step %s', (action, method, path, auth) => {
    expect(made(follow(blankForm('auth', collections), { action }))).toMatchObject({ type: 'auth', action, method, path, auth });
  });
});

describe('W3c-AC-3: settings of every kind', () => {
  it('a captured webhook', () => {
    expect(made({ ...blankForm('inbox', collections), status: '202', limits: { keep: '20' } })).toMatchObject({ type: 'inbox', method: 'ANY', path: '/webhooks', status: 202, body: { received: true }, keep: 20 });
  });
  it('the folder is the first tag, and the other tags stay', () => {
    expect(made({ ...blankForm('static', collections), path: '/a', folder: 'Shop', tags: 'two, three' })).toMatchObject({ tags: ['Shop', 'two', 'three'] });
    expect(made({ ...blankForm('static', collections), path: '/a' })).not.toHaveProperty('tags');
  });
  it('more paths', () => {
    expect(made({ ...blankForm('static', collections), path: '/a', aliases: '/b\n/c' })).toMatchObject({ aliases: ['/b', '/c'] });
    expect(fields({ ...blankForm('static', collections), path: '/a', aliases: 'b' })).toEqual(['aliases']);
  });
  it('limits that are left empty stay out of the file, and a wrong one says its range', () => {
    const form = blankForm('websocket', collections);
    expect(made(form)).not.toHaveProperty('maxConnections');
    expect(problemsOf({ ...form, limits: { maxConnections: '0' } })).toEqual([{ field: 'limits.maxConnections', message: 'Most connections: a whole number from 1 to 10,000.' }]);
  });
});

describe('follow', () => {
  it('changes the path and the method with the action while they are the usual ones', () => {
    const list = blankForm('crud', collections);
    expect(follow(list, { crudAction: 'create' })).toMatchObject({ method: 'POST', path: '/notes' });
    expect(follow(list, { crudAction: 'get' })).toMatchObject({ method: 'GET', path: '/notes/:id' });
  });
  it('keeps what the person wrote', () => {
    expect(follow({ ...blankForm('crud', collections), path: '/my/notes' }, { crudAction: 'create' })).toMatchObject({ method: 'POST', path: '/my/notes' });
    const read = { ...follow(blankForm('crud', collections), { crudAction: 'update' }), method: 'POST' as const, path: '/notes/:id/read' };
    expect(follow(read, { collection: 'other' })).toMatchObject({ method: 'POST', path: '/notes/:id/read' });
  });
});
