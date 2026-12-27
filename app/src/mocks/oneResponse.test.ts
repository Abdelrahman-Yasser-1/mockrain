import { describe, expect, it } from 'vitest';

import type { EndpointDef, Scenario } from '../api/types';
import { NORMAL } from './choices';
import type { ResponsesKept } from './drafts';
import { afterSave, builtInItem, deleteOne, dropOne, moveOne, renamesOf, saveOne, takeBack } from './oneResponse';
import { NEW_FILE } from './responseFile';
import { draftOf, mergeResponses, type ResponsesDraft, type ScenarioItem } from './responses';

const route = (scenarios?: Record<string, Scenario>, extra: object = {}): EndpointDef => ({ id: 'a', method: 'GET', type: 'static', path: '/a', status: 200, body: { b: 1 }, ...(scenarios === undefined ? {} : { scenarios }), ...extra });
const edit = (endpoint: EndpointDef, change: (draft: ResponsesDraft) => ResponsesDraft): ResponsesKept => ({ base: draftOf(endpoint), edited: change(draftOf(endpoint)) });
const patch = (key: string, change: Partial<ScenarioItem>) => (draft: ResponsesDraft): ResponsesDraft => ({ ...draft, items: draft.items.map((item) => (item.key === key ? { ...item, ...change } : item)) });

describe('W3c: saving one response', () => {
  const start = route({ late: { delayMs: 5, then: { after: 1, scenario: 'gone' } }, gone: { status: 410, description: 'kept' } });

  it('writes only that one, and leaves the edits of another as a draft', () => {
    const kept = edit(start, (draft) => patch('saved:gone', { status: '404' })(patch('saved:late', { delay: 'soon' })(draft)));
    const saved = saveOne(start, kept, 'saved:gone');
    expect(saved.route.scenarios).toEqual({ ...start.scenarios, gone: { status: 404, description: 'kept' } });
    expect(saved.kept?.edited.items.map((item) => [item.name, item.delay, item.status])).toEqual([['late', 'soon', ''], ['gone', '', '404']]);
    expect(saveOne(saved.route, saved.kept as ResponsesKept, 'saved:gone').route).toEqual(saved.route);
  });

  it('renames it where another response hands over to it, in the file and in the drafts', () => {
    const kept = edit(start, (draft) => patch('saved:late', { delay: '7' })(patch('saved:gone', { name: 'removed' })(draft)));
    expect(renamesOf(kept)).toEqual([['gone', 'removed']]);
    const saved = saveOne(start, kept, 'saved:gone');
    expect(saved.name).toBe('removed');
    expect(JSON.stringify(saved.route.scenarios)).toBe(JSON.stringify({ late: { delayMs: 5, then: { after: 1, scenario: 'removed' } }, removed: { status: 410, description: 'kept' } }));
    const next = saveOne(saved.route, saved.kept as ResponsesKept, 'saved:late');
    expect(next.route.scenarios?.late).toEqual({ delayMs: 7, then: { after: 1, scenario: 'removed' } });
    expect(next.kept).toBeNull();
  });

  it('goes on top of what the file has now', () => {
    const kept = edit(start, patch('saved:gone', { status: '404' }));
    const now = route({ added: { status: 201 }, late: {}, gone: { status: 410, headers: { a: 'b' } } }, { summary: 'new' });
    const saved = saveOne(now, kept, 'saved:gone');
    expect(saved.route).toEqual({ ...now, scenarios: { added: { status: 201 }, late: {}, gone: { status: 404, headers: { a: 'b' } } } });
    expect(saved.kept).toBeNull();
  });

  it('puts one back that was deleted in the file, because its edits are here', () => {
    const kept = edit(start, patch('saved:gone', { status: '404' }));
    expect(saveOne(route({ late: {} }), kept, 'saved:gone').route.scenarios).toEqual({ late: {}, gone: { status: 404, description: 'kept' } });
  });

  it('makes a built-in response the own one of the route', () => {
    const item = { ...builtInItem('serverError'), body: 'written' as const, bodyText: '{"m":1}' };
    const kept = edit(route(), (draft) => ({ ...draft, items: [...draft.items, item] }));
    const saved = saveOne(route(), kept, item.key);
    expect(saved).toMatchObject({ name: 'serverError', kept: null });
    expect(saved.route.scenarios).toEqual({ serverError: { status: 500, body: { m: 1 } } });
  });

  it('keeps one response when somebody made the same built-in one their own in the meantime', () => {
    const item = { ...builtInItem('serverError'), status: '502' };
    const kept = edit(route(), (draft) => ({ ...draft, items: [...draft.items, item] }));
    const now = route({ serverError: { status: 500, body: { theirs: true } } });
    const merged = mergeResponses(kept.base, kept.edited, draftOf(now));
    expect(merged.items.map(({ key, name, status }) => [key, name, status])).toEqual([['saved:serverError', 'serverError', '502']]);
    expect(saveOne(now, kept, item.key).route.scenarios).toEqual({ serverError: { status: 502 } });
  });

  it('saves Normal of a fixed route and nothing else', () => {
    const kept = edit(start, (draft) => ({ ...patch('saved:gone', { status: 'x' })(draft), fixed: { status: '201', sends: 'written', bodyText: '', file: NEW_FILE, headers: [] } }));
    const saved = saveOne(start, kept, NORMAL);
    expect(saved.route).toEqual({ id: 'a', method: 'GET', type: 'static', path: '/a', status: 201, scenarios: start.scenarios });
    expect(saved.kept?.edited.items[1]?.status).toBe('x');
    expect(saved.kept?.edited.fixed).toEqual(draftOf(saved.route).fixed);
  });
});

describe('W3c: typing while a save runs', () => {
  it('keeps what was typed after the save began', () => {
    const start = route({ a1: { status: 201 } });
    const kept = edit(start, patch('saved:a1', { name: 'a2', status: '202' }));
    const sent = kept.edited.items[0] as ScenarioItem;
    const { route: saved } = saveOne(start, kept, 'saved:a1');
    expect(afterSave(saved, kept, sent, 'a2')).toBeNull();
    const typed: ResponsesKept = { ...kept, edited: patch('saved:a1', { status: '203' })(kept.edited) };
    expect(afterSave(saved, typed, sent, 'a2')?.edited.items).toMatchObject([{ key: 'saved:a2', name: 'a2', status: '203' }]);
  });
});

describe('W3c: dropping the edits of one response', () => {
  it('keeps the edits of the others', () => {
    const start = route({ a1: { status: 201 }, b1: { status: 202 } });
    const kept = edit(start, (draft) => patch('saved:a1', { status: '400' })(patch('saved:b1', { status: '401' })(draft)));
    const next = dropOne(start, kept, 'saved:a1');
    expect(next?.edited.items.map((item) => item.status)).toEqual(['201', '401']);
    expect(dropOne(start, next, 'saved:b1')).toBeNull();
    expect(dropOne(start, null, 'saved:b1')).toBeNull();
  });
});

describe('W3c: deleting and moving one response', () => {
  const start = route({ first: { status: 500, then: { after: 2, scenario: 'gone' } }, gone: { status: 410 }, last: {} });

  it('hands over to Normal where the deleted one was next', () => {
    expect(deleteOne(start, 'gone').scenarios).toEqual({ first: { status: 500, then: { after: 2 } }, last: {} });
    expect('scenarios' in deleteOne(route({ only: {} }), 'only')).toBe(false);
  });
  it('still hands over to the built-in response of the same name', () => {
    const own = route({ first: { then: { after: 1, scenario: 'notFound' } }, notFound: { status: 404, body: 1 } });
    expect(deleteOne(own, 'notFound').scenarios).toEqual({ first: { then: { after: 1, scenario: 'notFound' } } });
  });
  it('takes back exactly, also after somebody else changed the route', () => {
    const after = deleteOne(start, 'gone');
    expect(JSON.stringify(takeBack(after, start, after))).toBe(JSON.stringify(start));
    const theirs = { ...after, summary: 'x', scenarios: { ...after.scenarios, more: {} } } as EndpointDef;
    const back = takeBack(theirs, start, after);
    expect(back).toEqual({ ...start, summary: 'x', scenarios: { ...start.scenarios, more: {} } });
    expect(Object.keys(back.scenarios ?? {})).toEqual(['first', 'gone', 'last', 'more']);
  });
  it('moves one place, and stops at the ends', () => {
    const names = (endpoint: EndpointDef) => Object.keys(endpoint.scenarios ?? {});
    expect(names(moveOne(start, 'gone', -1))).toEqual(['gone', 'first', 'last']);
    expect(names(moveOne(start, 'last', 1))).toEqual(['first', 'gone', 'last']);
    expect(names(takeBack(moveOne(start, 'gone', -1), start, moveOne(start, 'gone', -1)))).toEqual(['first', 'gone', 'last']);
  });
});
