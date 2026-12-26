import { describe, expect, it } from 'vitest';

import type { Definition } from '../api/types';

import { changesOf, definitionFrom, formFrom } from './draft';
import { delayOf, simulationOf } from './simulate';

const definition: Definition = {
  name: 'shop',
  auth: { accessTtlMin: 30, mode: 'cookie' },
  network: { preset: '3g-slow' },
  latency: { default: { minMs: 100, maxMs: 900 } },
  testMode: true,
  cors: { origins: '*' },
  faults: { failureRate: 0.05, failureStatus: 503, failureBody: { error: 'down' }, dropRate: 0.02, rateLimit: { requests: 10, perSeconds: 60, key: 'user' }, slowDownload: 64 },
  endpoints: [],
};

describe('What is simulated (T17.D4, S3)', () => {
  it('AC-D4-11: Settings keeps every simulation as it was, and names and writes the session mode', () => {
    const base = formFrom(definition);
    expect(base.session).toBe('cookie');
    expect(changesOf(base, base)).toEqual([]);
    const kept = { network: definition.network, latency: definition.latency, testMode: true, faults: definition.faults, cors: definition.cors };
    expect(definitionFrom(definition, base, false)).toMatchObject({ ...kept, auth: { mode: 'cookie' } });
    const bearer = { ...base, session: 'bearer' as const };
    expect(changesOf(base, bearer)).toEqual(['session mode']);
    const saved = definitionFrom(definition, bearer, false);
    expect(saved).toMatchObject(kept);
    expect(saved.auth).toEqual({ accessTtlMin: 30, refreshTtlDays: 30 });
  });

  it('AC-D4-12: says what is simulated in short words, and nothing when nothing is', () => {
    expect(simulationOf(definition)).toEqual(['Slow 3G', '100 to 900 ms delay', '5% errors (503)', '2% dropped connections', 'rate limit 10 per 60 s', 'slow transfers']);
    expect(simulationOf({ faults: { offline: true, failureRate: 0.05 }, network: { preset: 'instant' } })).toEqual(['Offline', '5% server errors (500)']);
    expect(simulationOf({ network: { preset: 'instant' }, testMode: true, faults: { failureBody: {} } })).toEqual([]);
  });

  it('W5: a delay of 0 over a preset simulates nothing by itself', () => {
    expect(simulationOf({ latency: { default: { fixedMs: 0 } } })).toEqual([]);
    expect(simulationOf({ latency: { default: { fixedMs: 0 } }, network: { preset: '3g-slow' } })).toEqual(['Slow 3G']);
  });

  it('W2: names the delay of every request in a few words, a preset by its name', () => {
    expect(delayOf({})).toBe('No delay');
    expect(delayOf({ network: { preset: 'instant' } })).toBe('No delay');
    expect(delayOf({ network: { preset: 'custom', downloadKbps: 100 } })).toBe('No delay');
    expect(delayOf({ latency: { default: { fixedMs: 0 } } })).toBe('No delay');
    expect(delayOf({ latency: { default: { fixedMs: 1500 } } })).toBe('1500 ms delay');
    expect(delayOf({ latency: { default: { minMs: 100, maxMs: 900 } }, network: { preset: '3g-slow' } })).toBe('100 to 900 ms delay');
    expect(delayOf({ network: { preset: '3g-slow' } })).toBe('Slow 3G');
    expect(delayOf({ network: { preset: 'timeout' } })).toBe('Timeouts');
  });
});

it('W5: a custom network without a speed simulates nothing', () => {
  expect(simulationOf({ network: { preset: 'custom' } })).toEqual([]);
  expect(simulationOf({ network: { preset: 'custom', downloadKbps: 400 } })).toEqual(['Custom network']);
});
