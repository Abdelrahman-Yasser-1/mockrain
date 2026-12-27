import { useEffect, useState } from 'react';

import type { BackendStatus, Definition, EndpointDef, HttpRequest } from '../api/types';
import { buildCall, defaultCall } from '../mocks/call';

/** The one thing to do next with a backend (T17.W7): start it, see it answer once, then connect the app. */
export type NextStep = Readonly<{ id: 'start' | 'wait' | 'send' | 'connect'; label: string }>;

/** `sampled` says whether a sample request got an answer from this backend before. */
export function nextStep(backend: BackendStatus, sampled: boolean): NextStep {
  if (backend.state === 'starting') return { id: 'wait', label: 'Starting…' };
  if (backend.state !== 'running') return { id: 'start', label: backend.crashed === true ? 'Start again' : 'Start' };
  return sampled ? { id: 'connect', label: 'Connect your app' } : { id: 'send', label: 'Send a sample request' };
}

/** Every backend answers this, also one without routes, and it needs no access key. */
export const HEALTH = '/__health';

/** How good a route is as a sample: the lower, the better. Null for a route that needs something first. */
function rank(endpoint: EndpointDef): number | null {
  if (endpoint.method !== 'GET' || endpoint.auth === 'bearer' || endpoint.path.includes(':')) return null;
  if (endpoint.type === 'crud') return endpoint.action === 'list' && !endpoint.path.endsWith('/search') ? 0 : 2;
  if (endpoint.type === 'static') return endpoint.request === undefined ? 1 : 3;
  return endpoint.type === 'handler' ? 3 : null;
}

/** A request that a person can send without choosing anything: the best list of the backend, or whether it is there. */
export function sampleCall(definition: Definition): HttpRequest {
  const ranked = (definition.endpoints ?? []).flatMap((endpoint) => {
    const place = rank(endpoint);
    return place === null ? [] : [{ endpoint, place }];
  });
  const basePath = typeof definition.basePath === 'string' ? definition.basePath : undefined;
  const best = definition.publicAccess === 'key' ? undefined : ranked.sort((a, b) => a.place - b.place)[0];
  return best === undefined ? { method: 'GET', path: HEALTH, headers: [], body: null } : buildCall(defaultCall(best.endpoint, basePath, undefined)).request;
}

const KEY = 'mockrain.sampled';
const EVENT = 'mockrain.sampled.changed';

/** The backends that answered a sample request, by path. Kept on this computer only. */
export function readSampled(): ReadonlySet<string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((path): path is string => typeof path === 'string') : []);
  } catch {
    return new Set();
  }
}
function save(paths: ReadonlySet<string>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...paths]));
  } catch {
    // Then the step comes back the next time.
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}
export const keepSample = (path: string): void => { save(new Set([...readSampled(), path])); };
/** A new backend starts from its first step, also in a folder that had another one before. */
export const forgetSample = (path: string): void => { save(new Set([...readSampled()].filter((item) => item !== path))); };

export function useSampled(): ReadonlySet<string> {
  const [paths, setPaths] = useState(readSampled);
  useEffect(() => {
    const update = () => { setPaths(readSampled()); };
    window.addEventListener(EVENT, update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return paths;
}
