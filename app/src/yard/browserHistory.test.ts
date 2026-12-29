import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { RUNNING } from '../test/fakeApi';
import { useNavigation } from './useNavigation';

afterEach(() => {
  vi.unstubAllEnvs();
  history.replaceState(null, '', '/');
  localStorage.clear();
  sessionStorage.clear();
});

it('AC-1: browser traversal respects Stay, Forward and reload under a hosted path', async () => {
  vi.stubEnv('MODE', 'web');
  history.replaceState(null, '', '/host/dashboard/');
  const view = renderHook(() => useNavigation([]));
  const nav = () => view.result.current;
  act(() => nav().go('about'));
  const about: unknown = history.state;
  act(() => nav().go('help'));
  const help: unknown = history.state;
  expect(help).not.toEqual(about);
  expect(location.pathname).toBe('/host/dashboard/');
  const clean = nav().leavingContext.editors.mark();
  history.back();
  await waitFor(() => expect(nav().leaving).toBe(true));
  act(() => nav().stay());
  await waitFor(() => expect(history.state).toEqual(help));
  expect(nav().current).toBe('help');
  history.back();
  await waitFor(() => expect(nav().leaving).toBe(true));
  act(() => nav().leaveNow());
  clean();
  await waitFor(() => expect(nav().current).toBe('about'));
  view.unmount();
  localStorage.clear();
  const reload = renderHook(() => useNavigation([]));
  expect(reload.result.current.current).toBe('about');
  history.forward();
  await waitFor(() => expect(reload.result.current.current).toBe('help'));
});

it('AC-1: desktop leaves browser history alone', () => {
  const view = renderHook(() => useNavigation([]));
  const before = history.length;
  act(() => view.result.current.go('help'));
  expect(history.length).toBe(before);
});

it('AC-1: a second Back while waiting changes the destination, and Stay restores both steps', async () => {
  vi.stubEnv('MODE', 'web');
  const view = renderHook(() => useNavigation([]));
  const nav = () => view.result.current;
  act(() => nav().go('about'));
  const about: unknown = history.state;
  act(() => nav().go('help'));
  act(() => nav().go('agents'));
  const agents: unknown = history.state;
  const clean = nav().leavingContext.editors.mark();
  history.back();
  await waitFor(() => expect(nav().leaving).toBe(true));
  history.back();
  await waitFor(() => expect(history.state).toEqual(about));
  act(() => nav().stay());
  clean();
  await waitFor(() => expect(history.state).toEqual(agents));
  expect(nav().current).toBe('agents');
  history.back();
  await waitFor(() => expect(nav().current).toBe('help'));
});

it('AC-1: a missing backend falls back in place and keeps Forward available', async () => {
  vi.stubEnv('MODE', 'web');
  const view = renderHook((present: boolean) => useNavigation(present ? [RUNNING] : []), { initialProps: true });
  const nav = () => view.result.current;
  act(() => nav().go('about'));
  act(() => nav().open(RUNNING.path, 'data'));
  act(() => nav().go('help'));
  view.rerender(false);
  history.back();
  await waitFor(() => expect(nav().current).toBe('home'));
  history.back();
  await waitFor(() => expect(nav().current).toBe('about'));
  history.go(2);
  await waitFor(() => expect(nav().current).toBe('help'));
});

it('AC-1: Back skips consecutive places that now resolve to the same workspace', async () => {
  vi.stubEnv('MODE', 'web');
  const view = renderHook((present: boolean) => useNavigation(present ? [RUNNING] : []), { initialProps: true });
  const nav = () => view.result.current;
  act(() => nav().go('about'));
  act(() => nav().go('home'));
  act(() => nav().open(RUNNING.path, 'data'));
  act(() => nav().go('help'));
  view.rerender(false);
  history.back();
  await waitFor(() => expect(nav().current).toBe('home'));
  history.back();
  await waitFor(() => expect(nav().current).toBe('about'));
  history.forward();
  await waitFor(() => expect(nav().current).toBe('home'));
  history.forward();
  await waitFor(() => expect(nav().current).toBe('help'));
});

it('AC-1: a fresh dashboard never carries address input into a new entry', () => {
  vi.stubEnv('MODE', 'web');
  history.replaceState(null, '', '/team/dashboard/?input=unsaved#untrusted');
  const view = renderHook(() => useNavigation([]));
  act(() => view.result.current.go('help'));
  expect(location.search + location.hash).toBe('');
  expect(location.pathname).toBe('/team/dashboard/');
});

it('AC-1: separate browser stacks restore independently despite shared window preferences', () => {
  vi.stubEnv('MODE', 'web');
  const first = renderHook(() => useNavigation([]));
  act(() => first.result.current.go('about'));
  const about: unknown = history.state;
  first.unmount();
  history.replaceState(null, '');
  const second = renderHook(() => useNavigation([]));
  act(() => second.result.current.go('help'));
  const help: unknown = history.state;
  second.unmount();
  history.replaceState(about, '');
  const reload = renderHook(() => useNavigation([]));
  expect(reload.result.current.current).toBe('about');
  reload.unmount();
  history.replaceState(help, '');
  expect(renderHook(() => useNavigation([])).result.current.current).toBe('help');
});
