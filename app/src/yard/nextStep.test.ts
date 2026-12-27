import { beforeEach, expect, it } from 'vitest';

import type { Definition, EndpointDef } from '../api/types';
import { RUNNING, STOPPED } from '../test/fakeApi';
import { stateLine, stateWord } from './BackendState';
import { forgetSample, HEALTH, keepSample, nextStep, readSampled, sampleCall } from './nextStep';

const route = (id: string, path: string, more: Partial<EndpointDef> = {}) => ({ id, type: 'crud', method: 'GET', path, collection: 'products', action: 'list', ...more }) as EndpointDef;
const backend = (endpoints: readonly EndpointDef[], more: Partial<Definition> = {}) => ({ name: 'shop', port: 8443, endpoints, ...more }) as Definition;
beforeEach(() => { localStorage.clear(); });

it('W7-AC-1: the next step is Start, then a sample request, then the app', () => {
  expect(nextStep(STOPPED, false)).toEqual({ id: 'start', label: 'Start' });
  expect(nextStep(STOPPED, true)).toEqual({ id: 'start', label: 'Start' });
  expect(nextStep({ ...STOPPED, state: 'starting' }, false)).toEqual({ id: 'wait', label: 'Starting…' });
  expect(nextStep(RUNNING, false)).toEqual({ id: 'send', label: 'Send a sample request' });
  expect(nextStep(RUNNING, true)).toEqual({ id: 'connect', label: 'Connect your app' });
});

it('W7: a backend that stopped by itself says so, and offers Start again', () => {
  const crashed = { ...STOPPED, state: 'error' as const, error: 'The engine stopped (exit code 1).', crashed: true };
  expect(stateWord(crashed)).toBe('Stopped by itself');
  expect(stateLine(crashed)).toBe('Stopped by itself · :8556');
  expect(nextStep(crashed, false)).toEqual({ id: 'start', label: 'Start again' });
  const failed = { ...crashed, crashed: false };
  expect(stateWord(failed)).toBe('Could not start');
  expect(nextStep(failed, false)).toEqual({ id: 'start', label: 'Start' });
});

it('W7-AC-1: the sample is a list that needs nothing, with the base path', () => {
  const routes = [
    route('login', '/auth/login', { type: 'auth', method: 'POST' }),
    route('me', '/auth/me', { type: 'auth', auth: 'bearer' }),
    route('search', '/products/search'),
    route('list', '/products'),
    route('one', '/products/:id', { action: 'get' }),
  ];
  expect(sampleCall(backend(routes, { basePath: '/api' }))).toMatchObject({ method: 'GET', path: '/api/products' });
});

it('W7: the sample skips routes that need a sign-in, a value, a socket or an upload', () => {
  const only = (item: EndpointDef) => sampleCall(backend([item])).path;
  expect(only(route('a', '/a', { auth: 'bearer' }))).toBe(HEALTH);
  expect(only(route('b', '/b/:id'))).toBe(HEALTH);
  expect(only(route('c', '/live', { type: 'websocket' }))).toBe(HEALTH);
  expect(only(route('d', '/feed', { type: 'sse' }))).toBe(HEALTH);
  expect(only(route('e', '/e', { method: 'POST' }))).toBe(HEALTH);
  expect(only(route('f', '/config', { type: 'static', body: {} }))).toBe('/config');
});

it('W7: with no route to call, or when every call needs a key, the sample asks whether the backend is there', () => {
  expect(sampleCall(backend([]))).toMatchObject({ method: 'GET', path: HEALTH });
  expect(sampleCall(backend([route('list', '/products')], { publicAccess: 'key' }))).toMatchObject({ path: HEALTH });
});

it('W7: which backends had a sample is kept for each one', () => {
  keepSample('/work/shop');
  keepSample('/work/shop');
  keepSample('/work/other');
  expect([...readSampled()]).toEqual(['/work/shop', '/work/other']);
  forgetSample('/work/shop');
  expect([...readSampled()]).toEqual(['/work/other']);
  localStorage.setItem('mockrain.sampled', '{broken');
  expect(readSampled().size).toBe(0);
});

it('W9: a backend on a team server has no port of its own, so none shows', () => {
  expect(stateLine({ ...RUNNING, port: 0 })).toBe('Running');
});
