import { act } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { adminRoutes, makeApi, renderWithApi } from '../test/fakeApi';
import { useEverySend } from './history';

const BACKEND = '/work/shop';
let reads = 0;
let show: (newest: string) => void = () => undefined;

/** Shows the newest call, as the log would give it. */
function Probe() {
  const [newest, setNewest] = useState<string>();
  useEffect(() => { show = setNewest; }, []);
  useEverySend(BACKEND, newest);
  return null;
}
function start() {
  reads = 0;
  renderWithApi(<Probe />, makeApi({ admin: adminRoutes({ 'GET /runner/history': () => { reads += 1; return []; } }) }));
}
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

afterEach(() => { vi.useRealTimers(); });

it('W4-AC-1: a call that comes just before the history is read makes it be read once more', async () => {
  vi.useFakeTimers();
  start();
  await wait(10);
  expect(reads).toBe(1);
  act(() => { show('first'); });
  await wait(390);
  // This one is in the log, and gets into the history a moment later.
  act(() => { show('second'); });
  await wait(20);
  expect(reads).toBe(2);
  await wait(6000);
  expect(reads).toBe(3);
});

it('W4: many calls make the history be read at most every five seconds', async () => {
  vi.useFakeTimers();
  start();
  await wait(10);
  for (let index = 0; index < 100; index += 1) {
    act(() => { show(String(index)); });
    await wait(100);
  }
  expect(reads).toBeLessThanOrEqual(4);
  await wait(10_000);
  const settled = reads;
  await wait(20_000);
  expect(reads).toBe(settled);
});
