import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { BRAND } from '../brand';
import { makeApi, renderWithApi } from '../test/fakeApi';
import { AboutScreen, versionLabel } from './AboutScreen';

const actions = { onWhatsNew: vi.fn(), onGuide: vi.fn(), onShortcuts: vi.fn() };
beforeEach(() => {
  document.documentElement.dataset.os = 'macos';
});
afterEach(() => {
  delete document.documentElement.dataset.os;
});

it('S8-AC-8: names an unreleased build plainly instead of showing 0.0.0', () => {
  expect(versionLabel('0.0.0')).toBe('Development build');
  expect(versionLabel('1.2.0')).toBe('Version 1.2.0');
});

it('S8-AC-8: links to the source on the web, and copies its address in the desktop app', () => {
  const api = makeApi();
  const { unmount } = renderWithApi(<AboutScreen {...actions} />, { ...api, capabilities: { ...api.capabilities, mode: 'web' } });
  expect(screen.getByText('Web dashboard')).toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute('href', BRAND.docker.sourceUrl);
  unmount();
  renderWithApi(<AboutScreen {...actions} />, { ...api, capabilities: { ...api.capabilities, mode: 'desktop' } });
  expect(screen.getByText('Desktop app on macOS')).toBeInTheDocument();
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByRole('button', { name: 'Copy the source code address' })).toBeInTheDocument();
});
