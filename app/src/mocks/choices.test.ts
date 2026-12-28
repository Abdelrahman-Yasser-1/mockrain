import { describe, expect, it } from 'vitest';

import type { EndpointDef, RequestEntry, Scenario } from '../api/types';
import { choicesOf, FAIL_ONCE, NORMAL, nowGets, ROTATING, sentenceOf, withFailOnce, withoutFailOnce } from './choices';

const route = (scenarios: Record<string, Scenario> = {}, extra: object = {}) => ({ id: 'a', type: 'static', method: 'GET', path: '/a', status: 201, scenarios, ...extra }) as EndpointDef;
const calls = (...items: [name: string | undefined, matchedBy: RequestEntry['matchedBy']][]) =>
  items.map(([scenario, matchedBy], index) => ({ id: index + 1, ...(scenario === undefined ? {} : { scenario }), matchedBy }) as RequestEntry);
const once: Scenario = { status: 500, then: { after: 1 } };

describe('choicesOf', () => {
  it('has Normal, the responses of the route, then Not found, Rate limited and Server error', () => {
    expect(choicesOf(route({ declined: { status: 402 }, slowly: { delayMs: 5 } }), undefined).map((item) => [item.status, item.label])).toEqual([
      [201, 'Normal'], [402, 'declined'], [201, 'slowly'], [404, 'Not found'], [429, 'Rate limited'], [500, 'Server error'],
    ]);
  });
  it('keeps the name and the place of a built-in response that the route made its own', () => {
    expect(choicesOf(route({ serverError: { status: 503 }, declined: { status: 402 } }), undefined).map((item) => [item.status, item.label, item.own])).toEqual([
      [201, 'Normal', false], [402, 'declined', true], [404, 'Not found', false], [429, 'Rate limited', false], [503, 'Server error', true],
    ]);
  });
  it('leaves out a built-in response that the route has under a name of its own, unless it is the active one', () => {
    const own = route({ 'server-error': { status: 500 }, 'Not Found': { status: 404 } });
    expect(choicesOf(own, undefined).map((item) => item.label)).toEqual(['Normal', 'Server error', 'Not found', 'Rate limited']);
    // Both are there, so the one of the route has the name that is in its file.
    expect(choicesOf(own, 'serverError').map((item) => item.label)).toEqual(['Normal', 'server-error', 'Not found', 'Rate limited', 'Server error']);
  });
  it('shows another built-in response while it is the active one', () => {
    expect(choicesOf(route(), 'forbidden').at(-1)).toMatchObject({ key: 'forbidden', label: 'Forbidden', status: 403 });
  });
  it('has the choice of a route that goes through its responses, after Normal', () => {
    expect(choicesOf(route({ a1: {} }, { rotation: 'sequential' }), undefined)[1]).toMatchObject({ key: ROTATING, label: 'In turn' });
    // Without a response of its own there is nothing to go through, and the engine sends Normal.
    expect(choicesOf(route({}, { rotation: 'random' }), undefined).some((item) => item.key === ROTATING)).toBe(false);
  });
});

describe('nowGets: what the next request of the app gets', () => {
  it('is Normal, the choice of the route, or the response that was chosen', () => {
    expect(nowGets(route(), undefined, [])).toEqual({ key: NORMAL });
    expect(nowGets(route({ b: {} }, { rotation: 'random' }), undefined, [])).toEqual({ key: ROTATING });
    expect(nowGets(route(), 'serverError', calls(['serverError', 'forced']))).toEqual({ key: 'serverError' });
  });
  it('is Normal when the chosen response is gone from the file', () => {
    expect(nowGets(route(), 'deleted', [])).toEqual({ key: NORMAL });
  });
  it('goes on after a response that hands over, though the engine still names the first one', () => {
    const failing = route({ failOnce: once, twice: { status: 500, then: { after: 2, scenario: 'late' } }, late: { delayMs: 9 } });
    expect(nowGets(failing, 'failOnce', [])).toEqual({ key: 'failOnce' });
    expect(nowGets(failing, 'failOnce', calls(['failOnce', 'forced']))).toEqual({ key: NORMAL, spent: 'failOnce' });
    expect(nowGets(failing, 'failOnce', calls(['failOnce', 'forced'], [undefined, 'then']))).toEqual({ key: NORMAL, spent: 'failOnce' });
    expect(nowGets(failing, 'twice', calls(['twice', 'forced']))).toEqual({ key: 'twice' });
    expect(nowGets(failing, 'twice', calls(['twice', 'forced'], ['twice', 'forced']))).toEqual({ key: 'late', spent: 'twice' });
    // A request that asked for a response by its header counts for nothing.
    expect(nowGets(failing, 'failOnce', calls(['failOnce', 'header']))).toEqual({ key: 'failOnce' });
  });
});

describe('sentenceOf', () => {
  it('says nothing about a plain Normal', () => {
    expect(sentenceOf(route({ late: { delayMs: 1 } }), { key: NORMAL })).toBeNull();
  });
  it('says what happens in every other case', () => {
    const say = (endpoint: EndpointDef, key: string, spent?: string) => sentenceOf(endpoint, { key, ...(spent === undefined ? {} : { spent }) });
    expect(say(route({ declined: { when: [{ part: 'query', name: 'a', test: 'present' }] } }), NORMAL)).toBe('Your app gets Normal, or the first response whose conditions match: declined.');
    expect(say(route(), 'serverError')).toBe('Your app gets Server error for every request.');
    expect(say(route({ failOnce: once }), 'failOnce')).toBe('Your app gets Fail once for the next request, then Normal.');
    expect(say(route({ twice: { then: { after: 2, scenario: 'notFound' } } }), 'twice')).toBe('Your app gets twice for the next 2 requests, then Not found.');
    expect(say(route({ failOnce: once }), NORMAL, 'failOnce')).toBe('Fail once was sent. Your app gets Normal again.');
    expect(say(route({ a1: {}, b1: {} }, { rotation: 'sequential' }), ROTATING)).toBe('Each request gets the next response: a1, b1, then the first again.');
    expect(say(route({ a1: {}, b1: {} }, { rotation: 'random' }), ROTATING)).toBe('Each request gets one of these at random: a1, b1.');
  });
});

describe('Fail once', () => {
  it('adds one response that hands over to Normal, and uses the one that is there', () => {
    const made = withFailOnce(route({ declined: {} }));
    expect(made).toMatchObject({ name: FAIL_ONCE, added: true });
    expect(made.endpoint.scenarios).toEqual({ declined: {}, failOnce: once });
    expect(withFailOnce(made.endpoint)).toEqual({ name: FAIL_ONCE, added: false, endpoint: made.endpoint });
  });
  it('never takes a response of the same name that does something else', () => {
    expect(withFailOnce(route({ failOnce: { status: 404 } }))).toMatchObject({ name: 'failOnce2', added: true });
  });
  it('goes away without touching anything else', () => {
    const { endpoint } = withFailOnce(route());
    expect(withoutFailOnce(endpoint, FAIL_ONCE).scenarios).toBeUndefined();
    expect(withoutFailOnce(route({ failOnce: { status: 404 } }), FAIL_ONCE).scenarios).toEqual({ failOnce: { status: 404 } });
  });
});
