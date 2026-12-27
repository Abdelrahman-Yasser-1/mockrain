import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { makeApi, renderWithApi, STOPPED } from '../test/fakeApi';
import { BackendNotice } from './BackendNotice';

const show = (backend: Parameters<typeof BackendNotice>[0]['backend']) => {
  const onStart = vi.fn();
  renderWithApi(<BackendNotice backend={backend} canManage busy={false} onStart={onStart} onChangePort={vi.fn()} />, makeApi());
  return onStart;
};

it('W7: the bar above a place says that the backend stopped by itself, and starts it again', () => {
  const onStart = show({ ...STOPPED, state: 'error', crashed: true, error: 'The engine stopped (exit code 1).' });
  expect(screen.getByRole('alert')).toHaveTextContent('shop ran, and then stopped by itself. The engine stopped (exit code 1).');
  fireEvent.click(screen.getByRole('button', { name: 'Start again' }));
  expect(onStart).toHaveBeenCalledOnce();
});

it('W7: a backend that could not start keeps its error and Change port', () => {
  show({ ...STOPPED, state: 'error', error: 'Port 8556 is already in use.' });
  expect(screen.getByRole('alert')).toHaveTextContent('Port 8556 is already in use.');
  expect(screen.queryByText(/by itself/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Change port' })).toBeInTheDocument();
});
