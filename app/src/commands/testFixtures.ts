import { vi } from 'vitest';
import type { CommandActions, CommandContext } from './registry';
/** The existing command tests describe the macOS map; registry.test checks every platform. */
export const context: CommandContext = {
  platform: 'macos',
  name: 'shop',
  hasProject: true,
  running: false,
  starting: false,
  busy: false,
  canCreate: true,
  canManage: true,
  hasDocs: true,
  desktop: false,
  modalOpen: false,
  anyRunning: false,
  canOpenPlaces: true,
  onRoutes: true,
};
export function makeActions(): CommandActions {
  return {
    create: vi.fn(),
    open: vi.fn(),
    go: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    restart: vi.fn(),
    changePort: vi.fn(),
    importFile: vi.fn(),
    connect: vi.fn(),
    share: vi.fn(),
    copyAddress: vi.fn(),
    reveal: vi.fn(),
    stopAll: vi.fn(),
    activate: vi.fn(),
    toggleRoutes: vi.fn(),
    environment: vi.fn(),
    theme: vi.fn(),
    search: vi.fn(),
    docs: vi.fn(),
    shortcuts: vi.fn(),
    help: vi.fn(),
    closeTab: vi.fn(),
    stepTab: vi.fn(),
    closeWindow: vi.fn(),
  };
}
export const projects = [{ path: '/work/shop', name: 'shop' }];
