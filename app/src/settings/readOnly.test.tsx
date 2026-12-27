import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import type { Role } from '../api/team';
import { RoleProvider } from '../hooks/team';
import { adminRoutes, makeApi, renderWithApi, RUNNING } from '../test/fakeApi';
import { SettingsPage } from './SettingsPage';

const definition = {
  name: 'shop',
  port: 8556,
  https: false,
  auth: { accessTtlMin: 30, refreshTtlDays: 30, seedUsers: [] },
  cors: { origins: ['http://localhost:5173'], credentials: false, maxAge: 600 },
  endpoints: [{ id: 'inbox.stripe', type: 'inbox', method: 'ANY', path: '/hooks/stripe' }],
  collections: [],
};
const hook = { id: 'orders', url: 'http://localhost:3000/…', events: ['products.created'], enabled: true, retries: { max: 3, backoff: 'exponential', baseMs: 1000 }, secretConfigured: true };

function show(role: Role) {
  renderWithApi(
    <RoleProvider role={role}>
      <SettingsPage backend={RUNNING} onOpen={vi.fn()} onSimulate={vi.fn()} />
    </RoleProvider>,
    makeApi({
      admin: adminRoutes({
        'GET /definition': () => definition,
        'GET /stats': () => ({}),
        'GET /access-key': () => ({ key: 'a'.repeat(64) }),
        'GET /oauth': () => ({ enabled: false, provider: 'google', clients: [], endpoints: { issuer: '', authorizationEndpoint: '', tokenEndpoint: '', userinfoEndpoint: '', jwksUri: '', discovery: '' } }),
        'GET /webhooks': () => [hook],
        'GET /webhook-deliveries': () => [{ id: 'whd_1', webhookId: 'orders', event: 'products.created', status: 'failed', attempt: 1, attempts: [{ n: 1, ms: 5, code: 500 }] }],
      }),
      certInfo: () => Promise.resolve({ hasCert: true, hasCa: true, lan: '192.168.1.20', missingAddresses: [] }),
    }),
  );
}

/** A section, and a text or control of it that shows once it was read. */
const SECTIONS: readonly (readonly [name: string, ready: string])[] = [
  ['Server and HTTPS', 'Port'],
  ['Responses', 'Common headers'],
  ['Sign-in and OAuth', 'Look like'],
  ['Push and webhooks', 'Deliveries'],
  ['Backup', 'TypeScript types'],
];

/** What a person can still press or change. The ? of a setting only explains it, so it stays on for everyone. */
const usable = (section: HTMLElement) =>
  [...section.querySelectorAll<HTMLElement>('button, input, select, textarea')]
    .filter((control) => !control.matches(':disabled'))
    .map((control) => control.getAttribute('aria-label') ?? control.textContent);

it.each(['viewer', 'editor'] as const)('W7-AC-2: a person with the role %s reads every section, can change none, and sees why', async (role) => {
  show(role);
  expect(screen.getByRole('status', { name: 'View only' })).toHaveTextContent(`You are ${role === 'editor' ? 'an' : 'a'} ${role} on this team server. Ask an admin to change settings.`);
  const nav = within(screen.getByRole('navigation', { name: 'Settings sections' }));
  for (const [name, ready] of SECTIONS) {
    await userEvent.click(nav.getByRole('button', { name }));
    const section = screen.getByRole('region', { name });
    await waitFor(() => { expect(section).toHaveTextContent(ready); });
    await waitFor(() => { expect(section.querySelectorAll('button, input, select, textarea').length, name).toBeGreaterThan(0); });
    expect(usable(section), name).toEqual([]);
  }
  expect(screen.queryByRole('region', { name: 'Unsaved changes' })).toBeNull();
  // Automated tests change nothing on the backend, so everyone can check requests there.
  await userEvent.click(nav.getByRole('button', { name: 'Automated tests' }));
  expect(screen.getByRole('button', { name: '+ Add expectation' })).toBeEnabled();
  // These two are not for this role at all.
  expect(nav.queryByRole('button', { name: 'Team' })).toBeNull();
  expect(nav.queryByRole('button', { name: 'Folder trust' })).toBeNull();
});

it('W7-AC-2: an admin can change what others only read', async () => {
  show('admin');
  expect(screen.queryByRole('status', { name: 'View only' })).toBeNull();
  const nav = within(screen.getByRole('navigation', { name: 'Settings sections' }));
  for (const [name, ready] of SECTIONS) {
    await userEvent.click(nav.getByRole('button', { name }));
    const section = screen.getByRole('region', { name });
    await waitFor(() => { expect(section).toHaveTextContent(ready); });
    await waitFor(() => { expect(usable(section).length, name).toBeGreaterThan(0); });
  }
});
