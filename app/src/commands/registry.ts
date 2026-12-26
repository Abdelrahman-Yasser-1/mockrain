import { BRAND } from '../brand';
import { BAR, MORE, NAMES } from '../yard/places';
import type { Destination } from '../yard/signalStore';

export type MenuGroup = 'app' | 'File' | 'Edit' | 'View' | 'Backend' | 'Window' | 'Help';
export type NativeRole =
  | 'hide'
  | 'quit'
  | 'undo'
  | 'redo'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'selectAll'
  | 'minimize'
  | 'maximize';
/**
 * A key with ⌘ on macOS and Ctrl on Windows and Linux, on its own when it is `plain`, or with the Control key on every
 * platform when it has `ctrl`. The window handles a `ctrl` key itself: it is not in the native menu.
 */
export type Shortcut = Readonly<{ key: string; shift?: boolean; alt?: boolean; plain?: boolean; ctrl?: boolean }>;
/** The operating system a shortcut and menu are built for. The web build uses the browser's OS. */
export type Platform = 'macos' | 'windows' | 'linux';
export type CommandContext = Readonly<{
  platform?: Platform;
  name: string;
  running: boolean;
  starting: boolean;
  busy: boolean;
  canCreate: boolean;
  canManage: boolean;
  hasProject: boolean;
  hasDocs: boolean;
  desktop: boolean;
  modalOpen: boolean;
  anyRunning: boolean;
  helpAvailable?: boolean;
  /** Whether first-visit tips show (T17.J1); names the tips command. */
  tipsEnabled?: boolean;
  /** Backends on this computer can get a share link; a team server's cannot (T17.I3). */
  canShare?: boolean;
  /** Whether there is a backend to open a place on: the one in use, else the last one used, else the first. */
  canOpenPlaces: boolean;
  /** Whether Routes of a running backend is open, where ⌘B shows or hides the list. */
  onRoutes?: boolean;
  /** How many tabs the page has open, in Routes and in Requests (T17.W3a). */
  openTabs?: number;
}>;
export type Command = Readonly<{
  id: string;
  title: string;
  group: string;
  summary?: string;
  kind?: 'project';
  menu?: MenuGroup;
  submenu?: string;
  shortcut?: Shortcut;
  /** Another key for the command, or its only one. It works in the window and is not in the native menu. */
  also?: Shortcut;
  nativeRole?: NativeRole;
  when: (context: CommandContext) => boolean;
  disabledReason?: string | ((context: CommandContext) => string);
  run: () => void | Promise<void>;
}>;
export type CommandActions = Readonly<{
  create: () => void;
  open: () => void;
  /** Opens the Workspace, a place of a backend or a page, as the bar and More do (T17.W2). */
  go: (id: Destination) => void;
  start: () => void;
  stop: () => void;
  restart: () => void | Promise<void>;
  /** Opens the port in Settings, also for a backend that could not start. */
  changePort: () => void;
  /** Opens New backend with an API file as its start. */
  importFile: () => void;
  connect: () => void;
  /** Opens Share a link for the selected backend (T17.I3). */
  share: () => void;
  copyAddress: () => void | Promise<void>;
  reveal: () => void | Promise<void>;
  stopAll: () => void;
  activate: (path: string) => void;
  /** Shows or hides the list of routes beside the open one. */
  toggleRoutes: () => void;
  /** Closes the active tab of Routes or Requests. */
  closeTab: () => void;
  stepTab: (by: 1 | -1) => void;
  /** The desktop app's window. The app goes on in the menu bar or the tray. */
  closeWindow: () => void | Promise<void>;
  /** Opens Requests, then its Environment menu (UX-15). */
  environment: () => void;
  theme: (value: 'light' | 'dark' | 'system') => void;
  search: () => void;
  docs: () => void | Promise<void>;
  shortcuts: () => void;
  /** Shows or hides the guide page of the open place beside it. */
  help: () => void;
  /** Turns first-visit tips on or off (T17.J1). */
  tips?: () => void;
  /** Shows every tip and tour again (T17.J1). */
  resetGuide?: () => void;
}>;
const always = () => true;
const project = (context: CommandContext) => context.hasProject;
const manageable = (context: CommandContext) =>
  context.hasProject && context.canManage && !context.busy;
/** Why the backend in use cannot be started, stopped or restarted now. */
const manageReason = (context: CommandContext): string => {
  if (!context.hasProject) return 'Open a backend first';
  if (!context.canManage) return 'Only an admin of this backend can do this';
  if (context.busy) return 'Wait until the last action has finished';
  return context.starting ? 'Wait until the backend has started' : 'Start the backend first';
};
const noAction = () => {
  /* Disabled entries never execute. */
};
/** Reads the OS from the platform string (`MacIntel`, `Win32`, `Linux x86_64`), or the user agent when it is empty. */
export function platformOf(platform: string, userAgent = ''): Platform {
  const os = platform || userAgent;
  if (/Mac|iPhone|iPad/.test(os)) return 'macos';
  if (/Win/.test(os)) return 'windows';
  return 'linux';
}
/** The desktop chrome's OS when the shell set one, otherwise the browser's. */
export function currentPlatform(): Platform {
  const os = typeof document === 'undefined' ? undefined : document.documentElement.dataset.os;
  if (os === 'macos' || os === 'windows' || os === 'linux') return os;
  return typeof navigator === 'undefined'
    ? 'linux'
    : platformOf(navigator.platform, navigator.userAgent);
}

/** The command that opens a place or a page. */
export const goId = (id: Destination): string => (id === 'whats-new' || id === 'about' ? `app:${id}` : `go:${id}`);
/** The per-platform shortcut map (amendment 64, T17.C16): the same keys, with ⌘ on macOS and Ctrl on Windows and Linux. */
const SHARED_SHORTCUTS: Readonly<Record<string, Shortcut>> = {
  // The places take their keys from the bar and More (T17.W2): ⌘1 to ⌘7 in the bar's order, ⌘0 and ⌘, for two of More.
  ...Object.fromEntries([...BAR, ...MORE].flatMap((item) => ('key' in item ? [[goId(item.id), { key: item.key }]] : []))),
  'backend:new': { key: 'n' },
  'backend:open-folder': { key: 'o' },
  // Opens Requests and its environment menu (UX-15).
  'requests:environment': { key: 'e' },
  'app:search': { key: 'k' },
  'backend:start-stop': { key: 's', shift: true },
  'app:help': { key: '/', shift: true },
  'app:shortcuts': { key: '/' },
  'view:toggle-routes': { key: 'b' },
  'tab:close': { key: 'w' },
  'window:close': { key: 'w', shift: true },
  'tab:next': { key: 'Tab', ctrl: true },
  'tab:previous': { key: 'Tab', ctrl: true, shift: true },
};
/** A browser needs these keys for its own tabs, so only the desktop app has them. */
const DESKTOP_KEYS: ReadonlySet<string> = new Set(['tab:close', 'window:close', 'tab:next', 'tab:previous']);
export const SHORTCUTS: Readonly<Record<Platform, Readonly<Record<string, Shortcut>>>> = {
  macos: SHARED_SHORTCUTS,
  windows: SHARED_SHORTCUTS,
  linux: SHARED_SHORTCUTS,
};
/** Second keys, the same on every platform. */
const ALSO: Readonly<Record<string, Shortcut>> = { 'go:help': { key: 'F1', plain: true } };
/** The commands that also work inside Connect, where help opens over it. */
export const HELP_COMMANDS: ReadonlySet<string> = new Set(['go:help', 'app:help']);

/** What the OS calls showing a folder in its file manager. */
export function revealTitle(platform: Platform = currentPlatform()): string {
  return {
    macos: 'Show in Finder',
    windows: 'Show in File Explorer',
    linux: 'Show in file manager',
  }[platform];
}

export function shortcutLabel(shortcut: Shortcut, platform: Platform = currentPlatform()): string {
  const key = shortcut.key === 'Enter' ? '↵' : shortcut.key === 'Tab' ? 'Tab' : shortcut.key.toUpperCase();
  if (shortcut.plain) return key;
  if (shortcut.ctrl && platform === 'macos') return `⌃${shortcut.shift ? '⇧' : ''}${key}`;
  return platform === 'macos'
    ? `${shortcut.alt ? '⌥' : ''}${shortcut.shift ? '⇧' : ''}⌘${key}`
    : `Ctrl+${shortcut.alt ? 'Alt+' : ''}${shortcut.shift ? 'Shift+' : ''}${key}`;
}
/** The key as the native menu writes it, or undefined for one the window handles itself. */
export function accelerator(shortcut: Shortcut): string | undefined {
  if (shortcut.ctrl) return undefined;
  return `CmdOrCtrl+${shortcut.alt ? 'Alt+' : ''}${shortcut.shift ? 'Shift+' : ''}${shortcut.key}`;
}
export function disabledReason(command: Command, context: CommandContext): string | undefined {
  if (command.nativeRole)
    return context.desktop ? undefined : 'Use the operating system or text field shortcut';
  if (context.modalOpen && !(HELP_COMMANDS.has(command.id) && context.helpAvailable))
    return 'Close the current dialog first';
  if (command.when(context)) return undefined;
  return typeof command.disabledReason === 'function'
    ? command.disabledReason(context)
    : (command.disabledReason ?? 'Open a backend first');
}
export async function executeCommand(
  commands: readonly Command[],
  id: string,
  context: CommandContext,
): Promise<boolean> {
  const command = commands.find((entry) => entry.id === id);
  if (!command || command.nativeRole || disabledReason(command, context)) return false;
  await command.run();
  return true;
}

/**
 * The palette, native menu and keyboard share these actions and gates. The platform picks the shortcuts and the
 * menu's shape: macOS has the app menu (About, Hide, Quit); Windows and Linux put Exit or Quit at the end of File
 * and About at the end of Help, and leave out the Edit roles their menus cannot provide (Undo and Redo).
 */
export function createRegistry(
  actions: CommandActions,
  backends: readonly Readonly<{ path: string; name: string }>[],
  context: CommandContext,
): readonly Command[] {
  const platform = context.platform ?? currentPlatform();
  const mac = platform === 'macos';
  const keys = SHORTCUTS[platform];
  const command = (
    id: string,
    title: string,
    menu: MenuGroup,
    run: Command['run'],
    when: Command['when'] = always,
    reason: Command['disabledReason'] = 'Open a backend first',
  ): Command => ({
    id,
    title,
    group: menu === 'app' ? BRAND.product.name : menu,
    menu,
    run,
    when,
    shortcut: context.desktop || !DESKTOP_KEYS.has(id) ? keys[id] : undefined,
    ...(ALSO[id] ? { also: ALSO[id] } : {}),
    disabledReason: reason,
  });
  const native = (role: NativeRole, title: string, menu: MenuGroup): Command => ({
    ...command(`native.${role}`, title, menu, noAction, (c) => c.desktop),
    nativeRole: role,
  });
  /** Every place and page opens with one command, named as the bar and More name it. */
  const go = (id: Destination, menu: MenuGroup = 'View', title: string = NAMES[id]): Command => {
    const run = () => {
      actions.go(id);
    };
    return BAR.some((item) => item.id === id) || id === 'settings'
      ? command(goId(id), title, menu, run, (c) => c.canOpenPlaces, 'Create or open a backend first')
      : command(goId(id), title, menu, run);
  };
  const running = (c: CommandContext) => manageable(c) && c.running;
  const name = context.name || 'backend';
  // An ordinary command, not the native role, so it opens the About screen in the web build too (T17.S8).
  const about = go('about', mac ? 'app' : 'Help', `About ${BRAND.product.name}`);
  const quit = native(
    'quit',
    { macos: `Quit ${BRAND.product.name}`, windows: 'Exit', linux: 'Quit' }[platform],
    mac ? 'app' : 'File',
  );
  const editRoles = mac
    ? (['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll'] as const)
    : (['cut', 'copy', 'paste', 'selectAll'] as const);
  return [
    ...(mac ? [about, native('hide', `Hide ${BRAND.product.name}`, 'app'), quit] : []),
    command(
      'backend:new',
      'New backend…',
      'File',
      actions.create,
      (c) => c.desktop || c.canCreate,
      'Only the owner can create backends',
    ),
    command('backend:open-folder', 'Open folder…', 'File', actions.open),
    command(
      'backend:import',
      'Import an API file…',
      'File',
      actions.importFile,
      (c) => c.desktop || c.canCreate,
      'Only the owner can create backends',
    ),
    command('tab:close', 'Close tab', 'File', actions.closeTab, (c) => (c.openTabs ?? 0) > 0, 'Open a route or a request first'),
    ...(context.desktop ? [command('window:close', 'Close window', 'File', actions.closeWindow)] : []),
    ...(mac ? [] : [quit]),
    ...editRoles.map((role) =>
      native(
        role,
        {
          undo: 'Undo',
          redo: 'Redo',
          cut: 'Cut',
          copy: 'Copy',
          paste: 'Paste',
          selectAll: 'Select all',
        }[role],
        'Edit',
      ),
    ),
    ...BAR.map((item) => go(item.id)),
    ...(['home', 'agents', 'share'] as const).map((id) => go(id)),
    command(
      'view:toggle-routes',
      'Show or hide routes',
      'View',
      actions.toggleRoutes,
      (c) => c.onRoutes === true,
      'Open Routes of a running backend first',
    ),
    command('tab:next', 'Next tab', 'View', () => { actions.stepTab(1); }, (c) => (c.openTabs ?? 0) > 1, 'Open a second tab first'),
    command('tab:previous', 'Previous tab', 'View', () => { actions.stepTab(-1); }, (c) => (c.openTabs ?? 0) > 1, 'Open a second tab first'),
    command('app:search', 'Search and actions', 'View', actions.search),
    ...(['system', 'light', 'dark'] as const).map((tone) => ({
      ...command(
        `app:appearance:${tone}`,
        { system: 'System', light: 'Light', dark: 'Dark' }[tone],
        'View',
        () => {
          actions.theme(tone);
        },
      ),
      submenu: 'Appearance',
    })),
    command(
      'backend:start-stop',
      `${context.running ? 'Stop' : 'Start'} ${name}`,
      'Backend',
      context.running ? actions.stop : actions.start,
      (c) => manageable(c) && !c.starting,
      manageReason,
    ),
    command(
      'backend:restart',
      `Restart ${name}`,
      'Backend',
      actions.restart,
      running,
      manageReason,
    ),
    command(
      'backend:change-port',
      'Change port…',
      'Backend',
      actions.changePort,
      (c) => c.hasProject && c.canManage,
      (c) => (c.hasProject ? 'Only an admin of this backend can do this' : 'Open a backend first'),
    ),
    // The one QR entry: Connect holds the phone address QR and, over HTTPS, the CA one (UX-17).
    command('backend:connect', 'Connect a device (QR)…', 'Backend', actions.connect, project),
    command(
      'backend:share',
      'Share a link…',
      'Backend',
      actions.share,
      (c) => c.canShare === true && c.hasProject && c.running,
      'Start a backend on this computer to share a link to it',
    ),
    command(
      'backend:copy-address',
      'Copy base URL',
      'Backend',
      actions.copyAddress,
      (c) => c.hasProject && c.running,
      'Start a backend to copy its base URL',
    ),
    command(
      'backend:show-in-finder',
      revealTitle(platform),
      'Backend',
      actions.reveal,
      (c) => c.desktop && c.hasProject,
      'Open a backend in the desktop app',
    ),
    go('settings', 'Backend'),
    // Linux menus cannot hold the minimize and maximize roles; its title bar has both buttons.
    ...(platform === 'linux'
      ? []
      : [
          native('minimize', 'Minimize', 'Window'),
          native('maximize', mac ? 'Zoom' : 'Maximize', 'Window'),
        ]),
    command(
      'backend:stop-all',
      'Stop all backends',
      'Window',
      actions.stopAll,
      (c) => c.anyRunning && !c.busy,
      'No running backends you can manage',
    ),
    ...backends.map((b) => ({
      ...command(`open:${b.path}`, `Open ${b.name}`, 'Window', () => {
        actions.activate(b.path);
      }),
      kind: 'project' as const,
    })),
    command(
      'requests:environment',
      'Environment menu',
      'View',
      actions.environment,
      (c) => c.canOpenPlaces,
      'Create or open a backend first',
    ),
    go('help', 'Help'),
    command('app:help', 'Help for this screen', 'Help', actions.help),
    command('app:shortcuts', 'Keyboard shortcuts', 'Help', actions.shortcuts),
    go('whats-new', 'Help'),
    ...(actions.tips
      ? [command('app:tips', context.tipsEnabled === false ? 'Show tips' : 'Hide tips', 'Help', actions.tips)]
      : []),
    ...(actions.resetGuide
      ? [command('app:reset-guide', 'Reset tips and tours', 'Help', actions.resetGuide)]
      : []),
    command(
      'docs',
      'Documentation',
      'Help',
      actions.docs,
      (c) => c.hasDocs && c.hasProject && c.running,
      'Start a backend to open its API documentation',
    ),
    ...(mac ? [] : [about]),
  ];
}
