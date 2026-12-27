import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import type { RunnerResponse } from '../api/admin-api.gen';
import type { Definition } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { RoleProvider } from '../hooks/team';
import { MocksScreen } from '../mocks/MocksScreen';
import { adminRoutes, makeApi, renderWithApi, RUNNING, type RouteHandler } from '../test/fakeApi';
import { RequestsScreen } from './RequestsScreen';
import { fingerprint, saveDrafts } from './model';

const response: RunnerResponse = {
  url: 'http://127.0.0.1:8556/orders',
  status: 200,
  statusText: 'OK',
  headers: [{ name: 'Content-Type', value: 'application/json' }],
  encoding: 'utf8',
  body: '[]',
  size: 2,
  truncated: false,
  timing: { totalMs: 12 },
  redirects: [],
  via: 'in-process',
};
const definition: Definition = { name: 'shop', endpoints: [{ id: 'orders', type: 'static', method: 'GET', path: '/orders', status: 200 }] };

function requests(method: string, routes: Record<string, RouteHandler> = {}, role: 'viewer' | 'owner' = 'owner', hold: string | null = null) {
  const input = { request: { method, url: '{{baseUrl}}/orders', headers: [{ name: 'Accept', value: '*/*' }] } };
  saveDrafts('/work/shop', { tabs: [{ id: 't1', name: 'Orders', path: 'Shop/Orders', input, saved: fingerprint(input) }], active: 't1' });
  const answer = adminRoutes({
    'GET /runner/requests': () => ({ collections: [], problems: [] }),
    'GET /runner/environments': () => ({ environments: [{ name: 'Local', builtIn: true, variables: [{ name: 'baseUrl', value: 'http://127.0.0.1:8556' }] }], problems: [] }),
    'GET /runner/history': () => [],
    'GET /runner/request': () => ({ path: 'Shop/Orders', name: 'Orders', ...input }),
    'POST /runner/send': () => response,
    ...routes,
  });
  renderWithApi(
    <RoleProvider role={role}>
      <RequestsScreen backend="/work/shop" />
    </RoleProvider>,
    // One route can be held, so that its call never ends.
    makeApi({ admin: (path, request) => (request.path === hold ? new Promise(() => undefined) : answer(path, request)) }),
  );
}

/** What each part is made of: the class only the shared component gives. */
const parts = (line: string, views: string, answer: string) => ({
  line: screen.getByRole('group', { name: line }).classList.contains('md-address'),
  views: screen.getByRole('tablist', { name: views }).closest('.md-views') !== null,
  response: screen.getByRole('region', { name: answer }).classList.contains('md-response'),
});

beforeEach(() => {
  window.localStorage.clear();
});

describe('T17.W6: Requests is made of the parts of Routes', () => {
  it('W6-AC-1: Requests and Routes draw their address line, tabs and response with the same components', async () => {
    requests('GET');
    const all = { line: true, views: true, response: true };
    expect(parts('Request', 'Request parts', 'Response')).toEqual(all);
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('200 OK')).toHaveClass('md-response-status');
    expect(screen.getByRole('tablist', { name: 'Response views' }).closest('.md-views')).not.toBeNull();
    cleanup();

    renderWithApi(
      <ToastProvider label="Notices" dismissLabel="Dismiss">
        <RoleProvider role="owner">
          <MocksScreen backend={RUNNING} />
        </RoleProvider>
      </ToastProvider>,
      makeApi({
        admin: adminRoutes({
          'GET /definition': () => definition,
          'GET /scenarios': () => ({ active: {}, endpoints: [] }),
          'GET /stats': () => ({ requestsPerMinute: 0, total: 0, errors: 0, errorRate: 0, collections: {}, endpoints: [] }),
        }),
      }),
    );
    await screen.findByRole('tablist', { name: 'Route views' });
    expect(parts('Request', 'Route views', 'Last response')).toEqual(all);
  });

  it('W6-AC-1: a live request shows its messages in the same parts', async () => {
    requests('WS');
    await screen.findByRole('region', { name: 'Messages' });
    expect(parts('Request', 'Request parts', 'Messages')).toEqual({ line: true, views: true, response: true });
    expect(screen.getByRole('button', { name: 'Connect' })).toHaveClass('md-address-send');
  });

  it('W6-AC-1: the parts say how much they hold, and nothing when they are empty', () => {
    requests('GET');
    const strip = screen.getByRole('tablist', { name: 'Request parts' }).parentElement ?? document.body;
    expect(within(strip).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Params', 'Authorization', 'Headers · 1', 'Body', 'Tests', 'Settings']);
  });

  it('keeps the focus on Send while the request is on its way', async () => {
    requests('GET', {}, 'owner', '/runner/send');
    const send = screen.getByRole('button', { name: 'Send' });
    await userEvent.click(send);
    expect(send).toHaveTextContent('Sending…');
    expect(send).toHaveFocus();
    expect(send).toBeEnabled();
  });

  it('says why a viewer cannot send', () => {
    requests('GET', {}, 'viewer');
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(screen.getByText('Sending a request needs the editor role.')).toBeInTheDocument();
  });
});
