import { describe, expect, it } from 'vitest';
import { buildMenu, menuCommandIds, type MenuModel } from './menu';
import { rankCommands } from './CommandPalette';
import {
  createRegistry,
  disabledReason,
  executeCommand,
  platformOf,
  revealTitle,
  SHORTCUTS,
  shortcutLabel,
  type Platform,
} from './registry';
import { BAR, MORE, PLACES } from '../yard/places';
import { context, makeActions, projects } from './testFixtures';

describe('Signal commands', () => {
  it('AC-1 exposes exactly the built Signal commands and unique shortcuts', () => {
    const commands = createRegistry(makeActions(), projects, context);
    expect(commands.map((c) => c.id).sort()).toEqual(
      [
        'go:mocks',
        'go:history',
        'go:traffic',
        'go:simulate',
        'go:data',
        'go:content',
        'go:runner',
        'go:home',
        'go:settings',
        'go:agents',
        'go:share',
        'app:about',
        'app:whats-new',
        'view:toggle-routes',
        'requests:environment',
        'tab:close',
        'tab:next',
        'tab:previous',
        'backend:start-stop',
        'backend:restart',
        'backend:change-port',
        'backend:import',
        'backend:connect',
        'backend:share',
        'backend:copy-address',
        'backend:show-in-finder',
        'backend:stop-all',
        'backend:new',
        'backend:open-folder',
        'app:search',
        'app:shortcuts',
        'app:help',
        'go:help',
        'docs',
        'app:appearance:system',
        'app:appearance:light',
        'app:appearance:dark',
        'open:/work/shop',
        ...[
          'hide',
          'quit',
          'undo',
          'redo',
          'cut',
          'copy',
          'paste',
          'selectAll',
          'minimize',
          'maximize',
        ].map((r) => `native.${r}`),
      ].sort(),
    );
    const shortcuts = commands.filter((c) => c.shortcut).map((c) => JSON.stringify(c.shortcut));
    expect(new Set(shortcuts).size).toBe(shortcuts.length);
    expect(commands.some((c) => c.id.startsWith('section:') || /later/i.test(c.title))).toBe(false);
  });
  it('AC-2 menu and palette expose identical non-role ids and the Backend order', () => {
    const commands = createRegistry(makeActions(), projects, context);
    const ids = (model: MenuModel): string[] =>
      model.flatMap((e) => (e.children ? ids(e.children) : e.role ? [] : [e.id]));
    expect(ids(buildMenu(commands, context)).sort()).toEqual(
      rankCommands(
        commands.filter((c) => !c.nativeRole),
        '',
      )
        .map((c) => c.id)
        .sort(),
    );
    expect(buildMenu(commands, context).map((e) => e.id)).toEqual([
      'app',
      'File',
      'Edit',
      'View',
      'Backend',
      'Window',
      'Help',
    ]);
    expect(
      buildMenu(commands, context)
        .find((e) => e.id === 'Backend')
        ?.children?.map((e) => e.id),
    ).toEqual([
      'backend:start-stop',
      'backend:restart',
      'backend:change-port',
      'backend:connect',
      'backend:share',
      'backend:copy-address',
      'backend:show-in-finder',
      'go:settings',
    ]);
    expect(
      buildMenu(commands, context)
        .find((e) => e.id === 'Backend')
        ?.children?.at(-1)?.accelerator,
    ).toBe('CmdOrCtrl+,');
  });
  it('W2: Change port needs an admin, and opens for a backend that is stopped or failed', async () => {
    const actions = makeActions();
    const command = createRegistry(actions, projects, context).find((c) => c.id === 'backend:change-port');
    if (!command) throw new Error('No Change port');
    expect(disabledReason(command, { ...context, running: false })).toBeUndefined();
    expect(disabledReason(command, { ...context, canManage: false })).toBe('Only an admin of this backend can do this');
    expect(disabledReason(command, { ...context, hasProject: false })).toBe('Open a backend first');
    await command.run();
    expect(actions.changePort).toHaveBeenCalledOnce();
  });
  it('W2: Import follows the rule of New backend', () => {
    const command = createRegistry(makeActions(), projects, context).find((c) => c.id === 'backend:import');
    if (!command) throw new Error('No Import');
    expect(command.title).toBe('Import an API file…');
    expect(disabledReason(command, { ...context, canCreate: false })).toBe('Only the owner can create backends');
  });
  it('W2-AC-1: the bar and More give every place its command, its name and its key', async () => {
    const actions = makeActions();
    const commands = createRegistry(actions, projects, context);
    const found = [...PLACES, BAR[0], ...MORE.slice(2, -1)].map(({ id }) => {
      const command = commands.find((c) => c.id === `go:${id}` || c.id === `app:${id}`);
      return [id, command?.id, command?.title, command?.shortcut && shortcutLabel(command.shortcut, 'macos'), command?.menu];
    });
    expect(found).toEqual([
      ['mocks', 'go:mocks', 'Routes', '⌘1', 'View'],
      ['history', 'go:history', 'History', '⌘2', 'View'],
      ['traffic', 'go:traffic', 'Traffic', '⌘3', 'View'],
      ['simulate', 'go:simulate', 'Simulate', '⌘4', 'View'],
      ['data', 'go:data', 'Data', '⌘5', 'View'],
      ['content', 'go:content', 'Content', '⌘6', 'View'],
      ['runner', 'go:runner', 'Requests', '⌘7', 'View'],
      ['home', 'go:home', 'Home', '⌘0', 'View'],
      ['settings', 'go:settings', 'Settings', '⌘,', 'Backend'],
      ['agents', 'go:agents', 'Agents', undefined, 'View'],
      ['share', 'go:share', 'Share', undefined, 'View'],
      ['whats-new', 'app:whats-new', "What's new", undefined, 'Help'],
      ['about', 'app:about', 'About Mockrain', undefined, 'app'],
    ]);
    for (const [id, command] of found) {
      await executeCommand(commands, String(command), context);
      expect(actions.go).toHaveBeenLastCalledWith(id);
    }
  });
  it('W2-AC-1: places open from Home and the pages too, as long as there is a backend to open', async () => {
    const actions = makeActions();
    const commands = createRegistry(actions, projects, context);
    const outside = { ...context, hasProject: false };
    const empty = { ...outside, canOpenPlaces: false };
    for (const { id } of [...PLACES, { id: 'settings' }]) {
      const command = commands.find((c) => c.id === `go:${id}`);
      expect(await executeCommand(commands, `go:${id}`, outside)).toBe(true);
      expect(command && disabledReason(command, empty)).toBe('Create or open a backend first');
    }
    for (const id of ['go:home', 'go:agents', 'go:share', 'app:whats-new', 'app:about']) expect(await executeCommand(commands, id, empty)).toBe(true);
  });
  it('AC-M23: UX-15 ⌘E is the Environment menu command, in the View menu, the palette and the shortcuts, and only with Requests', async () => {
    const actions = makeActions();
    const commands = createRegistry(actions, projects, context);
    const command = commands.find((c) => c.id === 'requests:environment');
    expect(command?.shortcut).toEqual({ key: 'e' });
    expect(buildMenu(commands, context).find((e) => e.id === 'View')?.children?.map((e) => e.id)).toContain('requests:environment');
    expect(rankCommands(commands, 'environment').map((c) => c.id)).toContain('requests:environment');
    expect(command?.when({ ...context, canOpenPlaces: false })).toBe(false);
    await executeCommand(commands, 'requests:environment', context);
    expect(actions.environment).toHaveBeenCalled();
  });
  it('W2: ⌘B shows or hides the routes on Routes, and elsewhere says to open Routes first', async () => {
    const actions = makeActions();
    const commands = createRegistry(actions, projects, context);
    const command = commands.find((c) => c.id === 'view:toggle-routes');
    expect(command?.title).toBe('Show or hide routes');
    expect(await executeCommand(commands, 'view:toggle-routes', { ...context, onRoutes: false })).toBe(false);
    expect(command && disabledReason(command, { ...context, onRoutes: false })).toBe('Open Routes of a running backend first');
    expect(await executeCommand(commands, 'view:toggle-routes', { ...context, onRoutes: true })).toBe(true);
    expect(actions.toggleRoutes).toHaveBeenCalledOnce();
  });
  it('W5: F1 opens the Help page, also over Connect, and the menu does not take it; the other key opens the page beside the place', async () => {
    const actions = makeActions();
    const commands = createRegistry(actions, projects, context);
    const help = commands.find((c) => c.id === 'go:help');
    const beside = commands.find((c) => c.id === 'app:help');
    expect([help?.title, help?.shortcut, help?.also && shortcutLabel(help.also, 'windows')]).toEqual(['Help', undefined, 'F1']);
    expect([beside?.title, beside?.shortcut && shortcutLabel(beside.shortcut, 'macos'), beside?.also]).toEqual(['Help for this screen', '⇧⌘/', undefined]);
    const model = buildMenu(commands, context);
    expect(model.find((e) => e.id === 'Help')?.children?.slice(0, 2).map((e) => [e.id, e.accelerator])).toEqual([['go:help', undefined], ['app:help', 'CmdOrCtrl+Shift+/']]);
    expect(menuCommandIds(model).has('go:help')).toBe(false);
    for (const id of ['go:help', 'app:help']) expect(await executeCommand(commands, id, { ...context, modalOpen: true })).toBe(false);
    for (const id of ['go:help', 'app:help']) expect(await executeCommand(commands, id, { ...context, modalOpen: true, helpAvailable: true })).toBe(true);
    expect(actions.go).toHaveBeenCalledExactlyOnceWith('help');
    expect(actions.help).toHaveBeenCalledOnce();
  });
  it('W2: Start, Stop and Restart say why they are not available', () => {
    const commands = createRegistry(makeActions(), projects, context);
    const reason = (id: string, patch: Partial<typeof context>) => {
      const command = commands.find((c) => c.id === id);
      return command && disabledReason(command, { ...context, ...patch });
    };
    expect(reason('backend:start-stop', { hasProject: false })).toBe('Open a backend first');
    expect(reason('backend:start-stop', { canManage: false })).toBe('Only an admin of this backend can do this');
    expect(reason('backend:start-stop', { busy: true })).toBe('Wait until the last action has finished');
    expect(reason('backend:start-stop', { starting: true })).toBe('Wait until the backend has started');
    expect(reason('backend:restart', {})).toBe('Start the backend first');
  });
  it('AC-3 execution rechecks permissions, pending actions and dialog ownership', async () => {
    const actions = makeActions();
    const commands = createRegistry(actions, projects, context);
    for (const patch of [
      { hasProject: false },
      { canManage: false },
      { busy: true },
      { starting: true },
      { modalOpen: true },
    ]) {
      expect(await executeCommand(commands, 'backend:start-stop', { ...context, ...patch })).toBe(
        false,
      );
    }
    expect(await executeCommand(commands, 'backend:start-stop', context)).toBe(true);
    expect(actions.start).toHaveBeenCalledOnce();
    const running = { ...context, running: true };
    const live = createRegistry(actions, projects, running);
    expect(live.find((c) => c.id === 'backend:start-stop')?.title).toBe('Stop shop');
    await executeCommand(live, 'backend:start-stop', running);
    expect(actions.stop).toHaveBeenCalledOnce();
    expect(await executeCommand(commands, 'backend:restart', context)).toBe(false);
    expect(await executeCommand(commands, 'backend:show-in-finder', context)).toBe(false);
    for (const c of commands)
      if (!c.when({ ...context, hasProject: false, canOpenPlaces: false }))
        expect(disabledReason(c, { ...context, hasProject: false, canOpenPlaces: false })).toBeTruthy();
  });
  it('AC-4 stop all remains accessible from Home and every action dispatches', async () => {
    const actions = makeActions();
    const live = { ...context, running: true, desktop: true, anyRunning: true, canShare: true };
    const commands = createRegistry(actions, projects, live);
    expect(
      await executeCommand(commands, 'backend:stop-all', {
        ...live,
        hasProject: false,
        canManage: false,
      }),
    ).toBe(true);
    for (const [id, action] of [
      ['backend:restart', actions.restart],
      ['backend:connect', actions.connect],
      ['backend:share', actions.share],
      ['backend:copy-address', actions.copyAddress],
      ['backend:show-in-finder', actions.reveal],
      ['app:search', actions.search],
    ] as const) {
      expect(await executeCommand(commands, id, live)).toBe(true);
      expect(action).toHaveBeenCalledOnce();
    }
    await executeCommand(commands, 'open:/work/shop', live);
    expect(actions.activate).toHaveBeenCalledWith('/work/shop');
  });
});

describe('commands per platform (T17.C16, amendment 64)', () => {
  const platforms: readonly Platform[] = ['macos', 'windows', 'linux'];
  const ids = (model: MenuModel): string[] =>
    model.flatMap((e) => (e.children ? ids(e.children) : e.role ? [] : [e.id]));
  const roles = (model: MenuModel): string[] =>
    model.flatMap((e) => (e.children ? roles(e.children) : e.role ? [e.role] : []));
  it.each(platforms)('%s: the menu and the palette list the same command ids', (platform) => {
    const local = { ...context, platform, desktop: true };
    const commands = createRegistry(makeActions(), projects, local);
    const palette = rankCommands(
      commands.filter((c) => !c.nativeRole),
      '',
    ).map((c) => c.id);
    expect(ids(buildMenu(commands, local)).sort()).toEqual([...palette].sort());
    expect(new Set(palette).size).toBe(palette.length);
  });
  it.each(platforms)('%s: every shortcut comes from the platform map and is unique', (platform) => {
    const commands = createRegistry(makeActions(), projects, { ...context, platform, desktop: true });
    const bound = commands.filter((c) => c.shortcut);
    expect(Object.fromEntries(bound.map((c) => [c.id, c.shortcut]))).toEqual(SHORTCUTS[platform]);
    const keys = bound.map((c) => JSON.stringify(c.shortcut));
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('uses ⌘ on macOS and Ctrl on Windows and Linux, in the palette and the menu', () => {
    const label = (platform: Platform, id: string) => {
      const local = { ...context, platform };
      const commands = createRegistry(makeActions(), projects, local);
      const shortcut = commands.find((c) => c.id === id)?.shortcut;
      const entry = buildMenu(commands, local)
        .flatMap((e) => e.children ?? [])
        .find((e) => e.id === id);
      expect(entry?.shortcut).toBe(shortcut && shortcutLabel(shortcut, platform));
      return entry?.shortcut;
    };
    expect(label('macos', 'app:search')).toBe('⌘K');
    expect(label('windows', 'app:search')).toBe('Ctrl+K');
    expect(label('linux', 'backend:start-stop')).toBe('Ctrl+Shift+S');
    expect(label('macos', 'view:toggle-routes')).toBe('⌘B');
    expect(label('windows', 'view:toggle-routes')).toBe('Ctrl+B');
    expect(label('linux', 'view:toggle-routes')).toBe('Ctrl+B');
  });
  it('W3a: the desktop app closes a tab with ⌘W and its window with ⇧⌘W; a browser keeps both keys', () => {
    const make = (desktop: boolean, platform: Platform = 'macos', openTabs = 2) => {
      const local = { ...context, platform, desktop, openTabs };
      const commands = createRegistry(makeActions(), projects, local);
      return { local, commands, find: (id: string) => commands.find((c) => c.id === id) };
    };
    const label = (id: string, platform: Platform) => {
      const shortcut = make(true, platform).find(id)?.shortcut;
      return shortcut && shortcutLabel(shortcut, platform);
    };
    const ids = ['tab:close', 'window:close', 'tab:next', 'tab:previous'];
    expect(ids.map((id) => label(id, 'macos'))).toEqual(['⌘W', '⇧⌘W', '⌃Tab', '⌃⇧Tab']);
    expect(ids.map((id) => label(id, 'windows'))).toEqual(['Ctrl+W', 'Ctrl+Shift+W', 'Ctrl+Tab', 'Ctrl+Shift+Tab']);
    expect(ids.map((id) => make(false).find(id)?.shortcut)).toEqual([undefined, undefined, undefined, undefined]);
    expect(make(false).find('window:close')).toBeUndefined();
    const { commands, local } = make(true);
    const file = buildMenu(commands, local).find((entry) => entry.id === 'File')?.children ?? [];
    expect(file.slice(-2).map((entry) => [entry.id, entry.accelerator])).toEqual([['tab:close', 'CmdOrCtrl+w'], ['window:close', 'CmdOrCtrl+Shift+w']]);
    // The window handles ⌃Tab itself, so the menu must not own it.
    expect(menuCommandIds(buildMenu(commands, local)).has('tab:next')).toBe(false);
  });
  it('W3a: the tab commands need a tab, and the others need two', () => {
    const why = (openTabs: number, id: string) => {
      const local = { ...context, desktop: true, openTabs };
      const command = createRegistry(makeActions(), projects, local).find((c) => c.id === id);
      return command && disabledReason(command, local);
    };
    expect(why(0, 'tab:close')).toBe('Open a route or a request first');
    expect(why(1, 'tab:close')).toBeUndefined();
    expect(why(1, 'tab:next')).toBe('Open a second tab first');
    expect(why(2, 'tab:previous')).toBeUndefined();
    expect(why(0, 'window:close')).toBeUndefined();
  });
  it('builds the native menu each platform can show', () => {
    const menu = (platform: Platform) => {
      const local = { ...context, platform, desktop: true };
      return buildMenu(createRegistry(makeActions(), projects, local), local);
    };
    const titles = (model: MenuModel) => model.map((e) => e.title);
    const group = (model: MenuModel, id: string) => model.find((e) => e.id === id);
    const mac = menu('macos');
    expect(titles(mac)).toEqual(['Mockrain', 'File', 'Edit', 'View', 'Backend', 'Window', 'Help']);
    expect(group(mac, 'app')?.children?.[0]).toMatchObject({ id: 'app:about', title: 'About Mockrain', enabled: true });
    expect(roles(mac)).toEqual([
      'hide',
      'quit',
      'undo',
      'redo',
      'cut',
      'copy',
      'paste',
      'selectAll',
      'minimize',
      'maximize',
    ]);
    for (const platform of ['windows', 'linux'] as const) {
      const model = menu(platform);
      expect(titles(model)).toEqual(['File', 'Edit', 'View', 'Backend', 'Window', 'Help']);
      expect(group(model, 'File')?.children?.at(-1)).toMatchObject({
        role: 'quit',
        title: platform === 'windows' ? 'Exit' : 'Quit',
      });
      expect(group(model, 'Help')?.children?.at(-1)).toMatchObject({ id: 'app:about' });
      expect(group(model, 'Edit')?.children?.map((e) => e.role)).toEqual([
        'cut',
        'copy',
        'paste',
        'selectAll',
      ]);
    }
    expect(roles(menu('windows'))).toContain('maximize');
    expect(roles(menu('linux'))).not.toContain('minimize');
    expect(
      platforms.map(
        (platform) =>
          group(menu(platform), 'Backend')?.children?.find((e) => e.id === 'backend:show-in-finder')
            ?.title,
      ),
    ).toEqual(platforms.map((platform) => revealTitle(platform)));
  });
  it('reads the platform from the browser', () => {
    expect(platformOf('MacIntel')).toBe('macos');
    expect(platformOf('Win32')).toBe('windows');
    expect(platformOf('Linux x86_64')).toBe('linux');
    expect(platformOf('', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
  });
});

describe('AC-M23: UX-17 one QR', () => {
  it('AC-M23: UX-17 lists one command for the QR, and it opens Connect', async () => {
    const actions = makeActions();
    const live = { ...context, running: true, desktop: true, anyRunning: true };
    const commands = createRegistry(actions, projects, live);
    const qr = commands.filter((c) => /QR/.test(c.title));
    expect(qr.map((c) => c.id)).toEqual(['backend:connect']);
    expect(await executeCommand(commands, 'backend:connect', live)).toBe(true);
    expect(actions.connect).toHaveBeenCalledOnce();
  });
});
