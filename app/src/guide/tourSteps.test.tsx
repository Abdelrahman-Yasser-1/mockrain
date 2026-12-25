import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { newTab, saveDrafts } from '../requests/model';
import { RUNNING } from '../test/fakeApi';
import { openWindow } from '../test/openWindow';
import { TOUR_STEPS } from './tourSteps';
import { TOURS } from './tours';

beforeEach(() => {
  localStorage.clear();
});

/** What a backend in use has: an open request, a device, and access for agents. */
const IN_USE: Parameters<typeof openWindow>[1] = {
  routes: {
    'GET /mcp': () => ({ available: true, url: 'http://localhost:8556/mcp', dir: RUNNING.path, settings: { enabled: true, profile: 'standard', disabledTools: [] }, tools: [] }),
    'GET /mcp/agents': () => [],
    'GET /mcp/connections': () => [],
    'GET /mcp/activity': () => ({ entries: [] }),
  },
  api: {
    listDevices: () =>
      Promise.resolve({
        hasCa: true,
        problems: [],
        devices: [{ id: 'phone', kind: 'iosSimulator', name: 'iPhone', detail: 'iOS 26', host: 'localhost', trust: 'trusted', trustNote: null, ready: true }],
      }),
  },
};

/** A step whose part is gone falls back to a card in the middle and says nothing, so only a test can find it. */
describe('W2: every tour points at something on the screen it opens', () => {
  it.each(TOURS.map((tour) => [tour.id, tour] as const))('%s', async (_id, tour) => {
    const open = newTab();
    saveDrafts(RUNNING.path, { tabs: [open], active: open.id });
    openWindow(tour.home ? 'home' : (tour.area ?? tour.place ?? 'home'), IN_USE);
    for (const step of TOUR_STEPS[tour.id] ?? []) {
      await waitFor(() => {
        expect(document.querySelector(step.target), `${step.title}: ${step.target}`).not.toBeNull();
      });
    }
  });
});
