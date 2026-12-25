import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { BackendStatus } from '../../api/types';
import { createEditors, LeavingContext, useUnsaved } from '../../hooks/unsaved';
import { useKeptDraft } from '../../hooks/useKeptDraft';
import { adminRoutes, makeApi, renderWithApi, RUNNING, STOPPED } from '../../test/fakeApi';
import { SimulationPill } from '../header/SimulationPill';
import { ToastProvider } from '../../components';
import { StatusBar, type StatusBarProps } from './StatusBar';

const run = vi.fn();
const onHelp = vi.fn();
const answers = (stats: unknown = { total: 3 }, network: unknown = {}) =>
  adminRoutes({ 'GET /stats': () => stats, 'GET /settings/network': () => network, 'GET /settings/faults': () => ({}) });
const bar = (props: Partial<StatusBarProps> = {}) => <StatusBar platform="macos" sends={false} run={run} helpOpen={false} onHelp={onHelp} {...props} />;
const open = (props: Partial<StatusBarProps> = {}, admin = answers()) => renderWithApi(bar(props), makeApi({ admin }));
const status = () => within(screen.getByRole('contentinfo', { name: 'Status' }));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('W2: the status bar', () => {
  it('counts the calls and names the delay, and each opens its place', async () => {
    open({ backend: RUNNING }, answers({ total: 1234 }, { latency: { default: { fixedMs: 1500 } } }));
    await userEvent.click(await status().findByRole('button', { name: 'Traffic · 1,234' }));
    expect(status().getByRole('button', { name: 'Traffic · 1,234' })).toHaveAttribute('title', 'Calls since shop started. Open Traffic');
    await userEvent.click(await status().findByRole('button', { name: '1500 ms delay' }));
    expect(run.mock.calls).toEqual([['go:traffic'], ['go:simulate']]);
  });

  it('says that test mode keeps the delay for the requests that ask for it', async () => {
    open({ backend: RUNNING }, answers({ total: 3 }, { latency: { default: { fixedMs: 1500 } }, testMode: true }));
    expect(await status().findByRole('button', { name: '1500 ms delay' })).toHaveAttribute('title', 'Test mode is on, so only a request that asks for this delay gets it. Open Simulate');
  });

  it('says No delay, and leaves the number out while there is none', async () => {
    open({ backend: RUNNING }, answers({}));
    expect(await status().findByRole('button', { name: 'No delay' })).toBeInTheDocument();
    expect(status().getByRole('button', { name: 'Traffic' })).toBeInTheDocument();
  });

  it.each(['stopped', 'error', 'starting'] as const)('asks a %s backend nothing, and shows no number and no delay', (state) => {
    const admin = answers();
    const backend: BackendStatus = { ...STOPPED, state };
    open({ backend }, admin);
    expect(status().getAllByRole('button').map((item) => item.textContent)).toEqual(['Traffic', 'Help']);
    expect(admin).not.toHaveBeenCalled();
  });

  it('forgets the number when the backend stops', async () => {
    function Stops() {
      const [backend, setBackend] = useState<BackendStatus>(RUNNING);
      return <>{bar({ backend })}<button onClick={() => { setBackend(STOPPED); }}>Stop it</button></>;
    }
    renderWithApi(<Stops />, makeApi({ admin: answers() }));
    await status().findByRole('button', { name: 'Traffic · 3' });
    await userEvent.click(screen.getByRole('button', { name: 'Stop it' }));
    expect(status().getByRole('button', { name: 'Traffic' })).toBeInTheDocument();
    expect(status().queryByRole('button', { name: 'No delay' })).toBeNull();
  });

  it('has only Help where no backend is open', async () => {
    open({ helpOpen: true });
    expect(status().getAllByRole('button').map((item) => item.textContent)).toEqual(['Help']);
    expect(status().getByRole('button', { name: 'Help' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(status().getByRole('button', { name: 'Help' }));
    expect(onHelp).toHaveBeenCalledOnce();
  });

  it('says which keys send only where they do, with the keys of the system', () => {
    const { unmount } = open({ backend: RUNNING });
    expect(status().queryByText(/to send/)).toBeNull();
    unmount();
    const mac = open({ backend: RUNNING, sends: true });
    expect(status().getByText('⌘ Enter to send')).toBeInTheDocument();
    mac.unmount();
    open({ backend: RUNNING, sends: true, platform: 'windows' });
    expect(status().getByText('Ctrl+Enter to send')).toBeInTheDocument();
  });

  it('counts unsaved drafts: the ones that wait and the ones open now', async () => {
    const editors = createEditors();
    function Edits() {
      const [, keep] = useKeptDraft<{ text: string }>(`request:${RUNNING.path}:get.a`);
      const [dirty, setDirty] = useState(false);
      useUnsaved(dirty);
      return <><button onClick={() => { keep({ text: 'a' }); }}>Keep</button><button onClick={() => { setDirty(!dirty); }}>Edit</button></>;
    }
    renderWithApi(<LeavingContext value={{ editors, leave: vi.fn() }}><Edits />{bar({ backend: RUNNING })}</LeavingContext>, makeApi({ admin: answers() }));
    expect(status().queryByText(/unsaved/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(status().getByText('1 unsaved draft')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(status().getByText('2 unsaved drafts')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(status().getByText('1 unsaved draft')).toBeInTheDocument();
  });

  it('asks the engine for each thing once in five seconds, together with the simulation pill', async () => {
    vi.useFakeTimers();
    const admin = answers();
    renderWithApi(
      <ToastProvider label="Notices" dismissLabel="Dismiss">
        <SimulationPill backend={RUNNING} canManage onOpen={vi.fn()} />
        {bar({ backend: RUNNING })}
      </ToastProvider>,
      makeApi({ admin }),
    );
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(admin).toHaveBeenCalledTimes(3);
    await act(() => vi.advanceTimersByTimeAsync(4700));
    expect(admin).toHaveBeenCalledTimes(3);
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(vi.mocked(admin).mock.calls.length).toBeLessThanOrEqual(3 * 5);
    expect(vi.mocked(admin).mock.calls.length).toBeGreaterThanOrEqual(3 * 4);
  });
});
