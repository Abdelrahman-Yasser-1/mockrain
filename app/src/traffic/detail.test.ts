import { describe, expect, it } from 'vitest';

import type { RequestEntry } from '../api/types';
import {
  curlOfEntry,
  headerList,
  holdsHidden,
  matchedLine,
  networkLines,
  prettyBody,
  replayOf,
  replayRow,
  runnerRequestOf,
  scenarioBlock,
  scenarioRequest,
  suggestedScenario,
} from './detail';

const entry = (over: Partial<RequestEntry> = {}): RequestEntry => ({
  id: 4,
  at: '2026-12-13T20:31:05.000Z',
  method: 'POST',
  url: '/v1/checkout?cart=19',
  status: 402,
  ms: 61,
  scenario: 'Card declined',
  matchedBy: 'header',
  req: {
    headers: { host: 'localhost:8556', 'content-type': 'application/json', authorization: '[REDACTED]', 'x-mockrain-scenario': 'card-declined', 'content-length': '40' },
    body: { cartId: 'crt_19' },
  },
  res: { headers: { 'x-request-id': 'r1', 'set-token': '[REDACTED]' }, body: { error: 'card_declined' } },
  ...over,
});

describe('reading a logged request', () => {
  it('AC-D3-12: lists headers in order and pretty-prints bodies', () => {
    expect(headerList({ a: '1', b: ['x', 'y'] })).toEqual([
      { name: 'a', value: '1' },
      { name: 'b', value: 'x, y' },
    ]);
    expect(headerList(undefined)).toEqual([]);
    expect(prettyBody({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(prettyBody('plain')).toBe('plain');
    expect(prettyBody(undefined)).toBeNull();
    expect(holdsHidden({ a: [{ b: '[REDACTED]' }] })).toBe(true);
    expect(holdsHidden({ a: 1 })).toBe(false);
  });

  it('AC-D3-13, W4: says why the response was chosen, or who served it instead', () => {
    expect(matchedLine(entry())).toBe('Card declined was chosen because the request asked for it by name (x-mockrain-scenario: card-declined).');
    expect(matchedLine(entry({ matchedBy: 'when', scenario: 'Added' }))).toBe('Added was chosen because the request met its conditions.');
    expect(matchedLine(entry({ matchedBy: 'forced', scenario: 'serverError' }))).toBe('Server error was chosen because it is the active response.');
    expect(matchedLine(entry({ matchedBy: 'normal', scenario: undefined }))).toBe('Normal was chosen because no other response applied.');
    expect(matchedLine(entry({ proxied: true, matchedBy: undefined }))).toBe('No route here matches, so the request went on to the real API.');
    expect(matchedLine(entry({ status: 404, matchedBy: undefined }))).toBe('No route matches this method and path.');
    expect(matchedLine(entry({ status: 401, matchedBy: undefined }))).toBe('The backend sent this itself, before a route chose a response.');
    expect(matchedLine(entry({ req: { body: '[4 bytes captured by the inbox]' } }))).toBe('A capture route took this request and keeps it.');
  });
});

describe('the simulated network', () => {
  it('W4: says what it did to the call', () => {
    expect(networkLines(undefined)).toEqual([]);
    expect(networkLines({ delayMs: 200, delaySource: 'endpoint', downloadKbps: 500, uploadKbps: 100 })).toEqual(['Held back 200 ms by the setting of the route.', 'Speed limit: download 500 kbps, upload 100 kbps.']);
    expect(networkLines({ delayMs: 900, delaySource: 'timeout', timedOut: true })).toEqual(['Held 900 ms, then the connection was closed.']);
    expect(networkLines({ testMode: true })).toEqual(['Test mode was on: no delay and no speed limit.']);
  });
});

describe('replay', () => {
  it('AC-D3-14: sends the method, path, headers and body again, leaving out hidden and per-connection headers', () => {
    const replay = replayOf(entry());
    expect(replay).toEqual({
      ok: true,
      request: {
        method: 'POST',
        path: '/v1/checkout?cart=19',
        headers: [
          ['content-type', 'application/json'],
          ['x-mockrain-scenario', 'card-declined'],
        ],
        body: '{"cartId":"crt_19"}',
      },
      hidden: ['authorization'],
      unsent: [],
      allHeaders: [
        ['content-type', 'application/json'],
        ['x-mockrain-scenario', 'card-declined'],
      ],
    });
    expect(replayOf(entry({ req: { headers: {} } }))).toMatchObject({ ok: true, request: { body: null } });
  });

  it('W4: names the headers that Send again cannot set, but not the ones that every client sets for itself', () => {
    const replay = replayOf(entry({ req: { headers: { accept: 'application/json', 'x-trace': 't1', 'user-agent': 'curl/8', 'sec-fetch-mode': 'cors' } } }));
    expect(replay).toMatchObject({ ok: true, request: { headers: [['accept', 'application/json']] }, hidden: [], unsent: ['x-trace'] });
    expect(replay.ok && replay.allHeaders.map(([name]) => name)).toEqual(['accept', 'x-trace', 'user-agent', 'sec-fetch-mode']);
  });

  it('W4: Copy as cURL has the whole address, every header that the log shows and the body', () => {
    expect(curlOfEntry(entry({ req: { headers: { 'x-trace': "it's", host: 'localhost', authorization: '[REDACTED]' }, body: { a: 1 } } }), 'http://localhost:8556')).toBe(
      `curl -X POST 'http://localhost:8556/v1/checkout?cart=19' -H 'x-trace: it'\\''s' --data-raw '{"a":1}'`,
    );
    expect(curlOfEntry(entry({ method: 'OPTIONS' }), 'http://localhost:8556')).toBeNull();
  });

  it('AC-D3-14: refuses what cannot be sent again', () => {
    expect(replayOf(entry({ method: 'HEAD' }))).toMatchObject({ ok: false });
    expect(replayOf(entry({ req: { headers: {}, body: '{"a":', truncated: true } }))).toMatchObject({ ok: false });
    expect(replayOf(entry({ req: { headers: {}, body: '[40 bytes captured by the inbox]' } }))).toMatchObject({ ok: false });
  });

  it('AC-D3-14: finds the replayed row after the newest one seen before it was sent', () => {
    const rows = [entry({ id: 4 }), entry({ id: 5, url: '/other' }), entry({ id: 6 })];
    expect(replayRow(rows, 4, 'POST', '/v1/checkout?cart=19')?.id).toBe(6);
    expect(replayRow(rows, 6, 'POST', '/v1/checkout?cart=19')).toBeUndefined();
  });
});

describe('save as response', () => {
  it('AC-D3-15: is offered only for a whole response from an endpoint of this backend', () => {
    expect(scenarioBlock(entry())).toBeNull();
    expect(scenarioBlock(entry({ proxied: true }))).not.toBeNull();
    expect(scenarioBlock(entry({ matchedBy: undefined, status: 404 }))).not.toBeNull();
    expect(scenarioBlock(entry({ status: 0 }))).toMatch(/closed/);
    expect(scenarioBlock(entry({ res: { body: '{"a', truncated: true } }))).toMatch(/start/);
  });

  it('AC-D3-15: sends the status, the headers that are not hidden and the body to the save route', () => {
    expect(scenarioRequest(entry(), 'Declined again', false)).toEqual({
      method: 'POST',
      url: '/v1/checkout?cart=19',
      name: 'Declined again',
      response: { status: 402, headers: [{ name: 'x-request-id', value: 'r1' }], encoding: 'utf8', body: '{"error":"card_declined"}' },
    });
    expect(scenarioRequest(entry({ res: {} }), 'Empty', true)).toMatchObject({ response: { body: '', headers: [] }, replace: true });
    expect(suggestedScenario(entry())).toBe('Card declined copy');
    expect(suggestedScenario(entry({ matchedBy: 'normal', scenario: undefined, status: 200 }))).toBe('Status 200');
  });
});

describe('open in Requests', () => {
  it('AC-D3-16: makes a request on the backend address with the same headers and body', () => {
    expect(runnerRequestOf(entry())).toEqual({
      method: 'POST',
      url: '{{baseUrl}}/v1/checkout?cart=19',
      headers: [
        { name: 'content-type', value: 'application/json' },
        { name: 'x-mockrain-scenario', value: 'card-declined' },
      ],
      body: { kind: 'json', text: '{\n  "cartId": "crt_19"\n}' },
    });
    expect(runnerRequestOf(entry({ method: 'GET', req: { headers: {} } }))).toEqual({ method: 'GET', url: '{{baseUrl}}/v1/checkout?cart=19', headers: [] });
    expect(runnerRequestOf(entry({ req: { headers: { 'x-trace': 't1' } } }))?.headers).toEqual([{ name: 'x-trace', value: 't1' }]);
    expect(runnerRequestOf(entry({ method: 'OPTIONS' }))).toBeNull();
  });
});
