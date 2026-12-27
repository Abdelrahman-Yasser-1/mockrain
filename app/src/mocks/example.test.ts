import { describe, expect, it } from 'vitest';

import type { Definition, EndpointDef } from '../api/types';
import { errorExample, normalExample, wrapped } from './example';

const rows = [{ id: 1, title: 'Tea', kind: 'hot', cost: 3 }, { id: 2, title: 'Ice', kind: 'cold', cost: 4 }, { id: 3, title: 'Mate', kind: 'hot', cost: 5 }, { id: 4, title: 'Chai', kind: 'hot', cost: 6 }];
const crud = (extra: object) => ({ id: 'a', type: 'crud', method: 'GET', path: '/drinks', collection: 'drinks', action: 'list', ...extra }) as EndpointDef;
const from = (extra: object) => normalExample(crud(extra), { rows, total: 40 });

describe('N7-AC-1: the preview of what a table route sends', () => {
  it('shows a list in each shape, without its hidden fields', () => {
    const shown = rows.slice(0, 3).map(({ id, title, kind }) => ({ id, title, kind }));
    expect(from({ hiddenFields: ['cost'] })).toEqual({ drinks: shown, total: 40, skip: 0, limit: 3 });
    expect(from({ hiddenFields: ['cost'], listShape: 'paged', defaultLimit: 10 })).toEqual({ items: shown, total: 40, page: 1, pageSize: 10 });
    expect(from({ hiddenFields: ['cost'], listShape: 'cursor' })).toEqual({ drinks: shown, next: 3 });
  });
  it('shows one record, also the only one of a person', () => {
    expect(from({ action: 'get' })).toEqual(rows[0]);
    expect(from({ action: 'get', single: true })).toEqual({ title: 'Tea', kind: 'hot', cost: 3 });
  });
  it('W9: leaves out whose record it is when a person has only one, as the engine does', () => {
    const owned = [{ id: 1, title: 'Tea', userId: 7 }];
    const example = (extra: object) => normalExample(crud({ action: 'get', ownerField: 'userId', ...extra }), { rows: owned, total: 1 });
    expect(example({ single: true })).toEqual({ title: 'Tea' });
    expect(example({})).toEqual(owned[0]);
  });
  it('shows the values of a field, once each and in order', () => {
    expect(from({ action: 'values', field: 'kind' })).toEqual(['cold', 'hot']);
  });
  it('shows a count under its name', () => {
    expect(from({ action: 'count' })).toEqual({ count: 40 });
    expect(from({ action: 'count', countName: 'unread' })).toEqual({ unread: 40 });
  });
  it('shows a write with the values that it always sets, or only that it worked', () => {
    expect(from({ action: 'create', set: { kind: 'new' } })).toEqual({ ...rows[0], kind: 'new' });
    expect(from({ action: 'update', reply: 'success' })).toEqual({ success: true });
    expect(from({ action: 'updateAll' })).toEqual({ updated: 40 });
    expect(from({ action: 'delete', deleteMarkers: false })).toEqual(rows[0]);
    expect(from({ action: 'delete' })).toMatchObject({ ...rows[0], isDeleted: true });
  });
  it('keeps to the rows that the route is limited to', () => {
    expect(normalExample(crud({ where: { kind: 'hot' }, action: 'count' }), { rows, total: 4 })).toEqual({ count: 3 });
    expect(from({ where: { kind: 'hot' } })).toMatchObject({ drinks: [rows[0], rows[2], rows[3]] });
  });
  it('is not known before the rows are there', () => {
    expect(normalExample(crud({}), {})).toBeUndefined();
    expect(normalExample(crud({ action: 'get' }), { rows: [], total: 0 })).toBeUndefined();
  });
});

describe('the example of the other kinds', () => {
  const route = (extra: object) => ({ id: 'a', method: 'POST', path: '/x', ...extra }) as EndpointDef;
  it('shows what the engine sends for each account step', () => {
    expect(normalExample(route({ type: 'auth', action: 'login' }), {})).toMatchObject({ username: 'mona', accessToken: '…', refreshToken: '…' });
    expect(normalExample(route({ type: 'auth', action: 'refresh' }), {})).toEqual({ accessToken: '…', refreshToken: '…' });
    expect(normalExample(route({ type: 'auth', action: 'photo' }), {})).toMatchObject({ username: 'mona' });
    expect(normalExample(route({ type: 'auth', action: 'otpResend' }), {})).toEqual({ success: true, retryAfterSec: 30 });
    expect(normalExample(route({ type: 'auth', action: 'resetPassword' }), {})).toEqual({ success: true });
    expect(normalExample(route({ type: 'users', action: 'get' }), {})).toMatchObject({ id: 1 });
  });
  it('shows an upload as one file, or as a list', () => {
    expect(normalExample(route({ type: 'upload' }), {})).toMatchObject({ mime: 'image/png' });
    expect(normalExample(route({ type: 'upload', multiple: true }), {})).toMatchObject({ files: [{ mime: 'image/png' }] });
  });
  it('shows the last response of code, because only the code knows', () => {
    expect(normalExample(route({ type: 'handler', file: 'handlers/a.js' }), {})).toBeUndefined();
    expect(normalExample(route({ type: 'handler', file: 'handlers/a.js' }), { last: { price: 4 } })).toEqual({ price: 4 });
  });
});

describe('what the backend puts around a body', () => {
  const definition = (responses: object, more: object = {}) => ({ responses, ...more }) as Definition;
  const wrapper = definition({ success: { data: '{{body}}', at: '{{now}}' } }, { responseTemplates: { list: { body: ['{{ body }}'] } } });
  it('puts the body into the success wrapper, or the one of the route', () => {
    expect(wrapped(wrapper, crud({}), { a: 1 })).toEqual({ data: { a: 1 }, at: '{{now}}' });
    expect(wrapped(wrapper, crud({ wrap: 'none' }), { a: 1 })).toEqual({ a: 1 });
    expect(wrapped(wrapper, crud({ wrap: 'list' }), { a: 1 })).toEqual([{ a: 1 }]);
    expect(wrapped({} as Definition, crud({}), { a: 1 })).toEqual({ a: 1 });
  });
  it('shows an error in the format of the backend', () => {
    expect(errorExample({} as Definition, 500)).toEqual({ type: 'about:blank', title: 'Internal Server Error', status: 500, message: 'Internal Server Error' });
    expect(errorExample(definition({ error: { format: 'dummyjson' } }), 429)).toEqual({ message: 'Too Many Requests' });
    expect(errorExample(definition({ error: { format: 'custom', template: { code: '{{status}}', text: 'E{{status}}: {{message}}', list: '{{errors}}' } } }), 404)).toEqual({ code: 404, text: 'E404: Not Found', list: [] });
    expect(errorExample({} as Definition, 418)).toMatchObject({ title: 'Error' });
  });
});
