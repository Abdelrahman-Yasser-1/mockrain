import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeApi, renderWithApi, RUNNING } from '../test/fakeApi';
import { CrashGuard } from './CrashGuard';
import { ProblemNotice } from './ProblemNotice';
import type { LastProblem, ReportSource } from './source';

const log = [JSON.stringify({ level: 50, time: 0, msg: 'handler failed', body: 'Mona' })];
function fakeSource(last: LastProblem | null = null, over: Partial<ReportSource> = {}): ReportSource {
  return {
    systemInfo: vi.fn(() => Promise.resolve({ version: '1.2.0', system: 'Windows', systemVersion: '10.0.26100', processor: 'x86_64', home: 'C:\\Users\\sam', user: 'sam' })),
    lastProblem: vi.fn(() => Promise.resolve(last)),
    forgetProblem: vi.fn(() => Promise.resolve()),
    engineLog: vi.fn(() => Promise.resolve(log)),
    openIssue: vi.fn(() => Promise.resolve()),
    ...over,
  };
}
const crash: LastProblem = { crashed: true, version: '1.1.0', message: 'index out of bounds at src/tray.rs:9', stack: 'thread main\n0: tray::build' };
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const text = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Report' });

describe('K2: the window crashes', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => undefined); });
  afterEach(() => { vi.restoreAllMocks(); });
  function Broken(): never {
    throw new TypeError('no route in C:\\Users\\sam\\shop');
  }

  it('says what happened, and shows the whole report before anything is opened', async () => {
    const source = fakeSource();
    render(<CrashGuard source={source}><Broken /></CrashGuard>);
    expect(screen.getByRole('heading', { name: 'The window stopped working' })).toBeInTheDocument();
    expect(screen.getByText(/Your backends keep running/)).toBeInTheDocument();
    expect(button('Load the window again')).toBeInTheDocument();
    await userEvent.click(button('Report this problem'));
    await waitFor(() => { expect(text().value).toContain('System: Windows 10.0.26100 (x86_64)'); });
    expect(text().value).toContain('Broken');
    expect(text().value).toContain('handler failed');
    expect(text().value).not.toMatch(/sam|Mona/);
    expect(source.openIssue).not.toHaveBeenCalled();
  });

  it('shows the app when nothing is wrong', () => {
    render(<CrashGuard source={fakeSource()}><p>fine</p></CrashGuard>);
    expect(screen.getByText('fine')).toBeInTheDocument();
  });
});

describe('K2: the app crashed last time', () => {
  it('sends the text that the person sees, with their changes', async () => {
    const source = fakeSource(crash);
    renderWithApi(<ProblemNotice source={source} />, makeApi());
    await userEvent.click(await screen.findByRole('button', { name: 'Report this problem' }));
    await waitFor(() => { expect(text().value).toContain('App: 1.1.0'); });
    await userEvent.clear(text());
    await userEvent.type(text(), 'My own words');
    await userEvent.click(button('Open a new issue'));
    const url = new URL(String(vi.mocked(source.openIssue).mock.calls[0]?.[0]));
    expect(url.searchParams.get('body')).toBe('My own words');
    expect(url.searchParams.get('title')).toContain('The app crashed: index out of bounds');
    expect(await screen.findByText(/Nothing is sent until you send it there/)).toBeInTheDocument();
    await userEvent.click(button('Close'));
    expect(screen.queryByRole('button', { name: 'Report this problem' })).not.toBeInTheDocument();
    expect(source.forgetProblem).toHaveBeenCalledOnce();
  });

  it('keeps the notice when the person only looked', async () => {
    const source = fakeSource(crash);
    renderWithApi(<ProblemNotice source={source} />, makeApi());
    await userEvent.click(await screen.findByRole('button', { name: 'Report this problem' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close' }));
    expect(button('Report this problem')).toBeInTheDocument();
    expect(source.forgetProblem).not.toHaveBeenCalled();
  });

  it('copies the whole report, also when the address can hold only a part, and says so', async () => {
    const user = userEvent.setup();
    const source = fakeSource({ ...crash, stack: 'frame of the stack\n'.repeat(400) });
    renderWithApi(<ProblemNotice source={source} />, makeApi());
    await user.click(await screen.findByRole('button', { name: 'Report this problem' }));
    expect(await screen.findByText(/too long for the address of the page/)).toBeInTheDocument();
    await user.click(button('Copy the report'));
    expect(await navigator.clipboard.readText()).toContain(text().value);
  });

  it('says that nobody knows the reason when there is none', async () => {
    renderWithApi(<ProblemNotice source={fakeSource({ crashed: false, version: '1.1.0', message: '', stack: '' })} />, makeApi());
    expect(await screen.findByText(/did not close normally/)).toBeInTheDocument();
  });

  it('goes away for good', async () => {
    const source = fakeSource(crash);
    renderWithApi(<ProblemNotice source={source} />, makeApi());
    await userEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
    expect(source.forgetProblem).toHaveBeenCalledOnce();
    expect(screen.queryByText(/crashed/)).not.toBeInTheDocument();
  });

  it('says so when the page cannot be opened or the facts cannot be read', async () => {
    const source = fakeSource(crash, { openIssue: () => Promise.reject(new Error('No browser.')) });
    const { unmount } = renderWithApi(<ProblemNotice source={source} />, makeApi());
    await userEvent.click(await screen.findByRole('button', { name: 'Report this problem' }));
    await screen.findByRole('textbox', { name: 'Report' });
    await userEvent.click(button('Open a new issue'));
    expect(await screen.findByText('No browser.')).toBeInTheDocument();
    unmount();
    renderWithApi(<ProblemNotice source={fakeSource(crash, { systemInfo: () => Promise.reject(new Error('Not allowed.')) })} />, makeApi());
    await userEvent.click(await screen.findByRole('button', { name: 'Report this problem' }));
    expect(await screen.findByText('Not allowed.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Report' })).not.toBeInTheDocument();
  });
});

describe('K2: an engine stops by itself', () => {
  const crashed = { ...RUNNING, state: 'error' as const, crashed: true, error: 'The engine stopped (exit code 4). disk full' };

  it('offers a report with the log of that backend', async () => {
    const source = fakeSource();
    renderWithApi(<ProblemNotice source={source} />, makeApi({ listBackends: () => Promise.resolve([RUNNING, { ...crashed, path: '/b', name: 'pay' }]) }));
    expect(await screen.findByText(/engine of pay stopped by itself/)).toBeInTheDocument();
    await userEvent.click(button('Report this problem'));
    await waitFor(() => { expect(text().value).toContain('disk full'); });
    expect(source.engineLog).toHaveBeenCalledWith('/b');
  });

  it('is quiet for a start that failed, which is a thing to fix and not a crash', async () => {
    const listBackends = vi.fn(() => Promise.resolve([{ ...crashed, crashed: false }]));
    renderWithApi(<ProblemNotice source={fakeSource()} />, makeApi({ listBackends }));
    await waitFor(() => { expect(listBackends).toHaveBeenCalled(); });
    expect(screen.queryByRole('button', { name: 'Report this problem' })).not.toBeInTheDocument();
  });

  it('comes back when the engine crashes again after a new start', async () => {
    let list = [crashed];
    const { queryClient } = renderWithApi(<ProblemNotice source={fakeSource()} />, makeApi({ listBackends: () => Promise.resolve(list) }));
    await userEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('button', { name: 'Report this problem' })).not.toBeInTheDocument();
    list = [{ ...RUNNING, crashed: false } as typeof crashed];
    // The client tells React on the next timer, so each answer gets its own render.
    const refetch = () => act(async () => { await queryClient.refetchQueries(); await new Promise((done) => { setTimeout(done, 5); }); });
    await refetch();
    list = [crashed];
    await refetch();
    expect(await screen.findByRole('button', { name: 'Report this problem' })).toBeInTheDocument();
  });
});
