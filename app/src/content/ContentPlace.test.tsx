import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MediaUse } from '../api/types';
import { ToastProvider } from '../components';
import { adminRoutes, makeApi, renderWithApi, RUNNING, STOPPED } from '../test/fakeApi';
import { ContentPlace } from './ContentPlace';

const logo = { id: 'logo.png', url: '/media/logo.png', originalName: 'logo.png', mime: 'image/png', size: 10, createdAt: '2026-12-25T10:00:00.000Z' };
const uses: MediaUse[] = [
  { kind: 'record', collection: 'products', id: 1, field: 'image', label: 'Lamp' },
  { kind: 'entry', type: 'article', id: 2, field: 'cover', title: 'Winter sale', status: 'draft', locales: ['en'] },
];

function setup(onOpenTable = vi.fn()) {
  const api = makeApi({
    admin: adminRoutes({
      'GET /content/config': () => ({ mount: '/content', locales: ['en'], defaultLocale: 'en', versionsKept: 10 }),
      'GET /content/types': () => [{ name: 'article', label: 'Article', entries: 0, fields: [{ name: 'title', type: 'string', required: true }] }],
      'GET /content/entries': () => ({ items: [], total: 0, skip: 0, limit: 200 }),
      'GET /media': () => ({ items: [logo], total: 1, skip: 0, limit: 60 }),
      'GET /media/usage': () => ({ files: 1, bytes: 10, maxBytes: 100 }),
      'GET /media/:id/used-by': () => ({ uses }),
    }),
  });
  renderWithApi(<ToastProvider label="Notices" dismissLabel="Dismiss"><ContentPlace backend={RUNNING} onOpenTable={onOpenTable} /></ToastProvider>, api);
  return onOpenTable;
}

beforeEach(() => {
  localStorage.clear();
});

describe('Content place (T17.W2)', () => {
  it('W6-AC-2: opens on the entries, and each of the four sections opens by its name', async () => {
    setup();
    const nav = screen.getByRole('navigation', { name: 'Content sections' });
    expect(within(nav).getAllByRole('button').map((button) => button.textContent)).toEqual(['Entries', 'Content types', 'Languages', 'Media']);
    expect(within(nav).getByRole('button', { name: 'Entries' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('heading', { level: 2, name: 'Article' })).toBeInTheDocument();
    for (const name of ['Content types', 'Languages', 'Media']) {
      await userEvent.click(within(nav).getByRole('button', { name }));
      expect(within(nav).getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
      expect(await screen.findByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
  });

  it('W2: a file leads to the record that uses it, in Data, and to the entries', async () => {
    const onOpenTable = setup();
    const nav = screen.getByRole('navigation', { name: 'Content sections' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Media' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Open the products table, record 1' }));
    expect(onOpenTable).toHaveBeenCalledWith('products');
    await userEvent.click(screen.getByRole('button', { name: 'Open the content entries, article entry 2' }));
    expect(within(nav).getByRole('button', { name: 'Entries' })).toHaveAttribute('aria-current', 'page');
  });

  it('W2: a stopped backend shows the stopped line and reads nothing', () => {
    const api = makeApi();
    renderWithApi(<ContentPlace backend={STOPPED} onOpenTable={vi.fn()} />, api);
    expect(screen.getByText('Entries and media are read from shop while it runs. Start it to see and edit them.')).toBeInTheDocument();
    expect(api.admin).not.toHaveBeenCalled();
  });
});
