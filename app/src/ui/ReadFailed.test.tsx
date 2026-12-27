import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '../components';
import { ContentPlace } from '../content/ContentPlace';
import { DataPlace } from '../content/DataPlace';
import { MocksScreen } from '../mocks/MocksScreen';
import { HistoryPlace } from '../requests/HistoryPlace';
import { RequestsScreen } from '../requests/RequestsScreen';
import { adminRoutes, makeApi, renderWithApi, reply, RUNNING } from '../test/fakeApi';
import { ReadFailed } from './ReadFailed';

const go = () => undefined;
const PLACES: Readonly<Record<string, [place: ReactElement, path: string]>> = {
  Routes: [<MocksScreen key="routes" backend={RUNNING} onOpenTable={go} onOpenUsers={go} />, '/definition'],
  History: [<HistoryPlace key="history" backend={RUNNING.path} onOpen={go} onOpenRoute={go} onOpenRoutes={go} />, '/runner/history'],
  Requests: [<RequestsScreen key="requests" backend={RUNNING.path} />, '/runner/requests'],
  Data: [<DataPlace key="data" backend={RUNNING} />, '/collections'],
  Content: [<ContentPlace key="content" backend={RUNNING} onOpenTable={go} />, '/content/types'],
};

describe('W9: a place whose first read failed', () => {
  it.each(Object.entries(PLACES))('%s says what went wrong and can ask again', async (_name, [place, path]) => {
    const failed = vi.fn(() => reply({ detail: 'The disk is full.' }, 500));
    renderWithApi(<ToastProvider label="Notices" dismissLabel="Dismiss">{place}</ToastProvider>, makeApi({ admin: adminRoutes({ [`GET ${path}`]: failed }) }));
    expect(await screen.findByText('The disk is full.')).toBeInTheDocument();
    const asked = failed.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => { expect(failed.mock.calls.length).toBeGreaterThan(asked); });
  });

  it('keeps the focus in the page when the place comes back', async () => {
    const page = (failed: boolean, retry: () => Promise<void>) => <main>{failed ? <ReadFailed what="The routes" error="No answer." retry={retry} /> : <h1>Routes</h1>}</main>;
    const back = vi.fn();
    const { rerender } = renderWithApi(page(true, () => { back(); return Promise.resolve(); }), makeApi());
    back.mockImplementation(() => { rerender(page(false, () => Promise.resolve())); });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => { expect(screen.getByRole('main')).toHaveFocus(); });
  });
});
