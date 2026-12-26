# Commands — T17.C11, per platform T17.C16

`registry.ts` defines the commands used by Search and actions (⌘K or Ctrl+K), keyboard
handling and the native menu. Each command supplies its stable id, title,
menu position, action, availability predicate and disabled explanation. Dynamic
Start/Stop and Restart titles include the selected backend's name.

Shortcuts come from one map per platform, `SHORTCUTS` (amendment 64): ⌘ on macOS,
Ctrl on Windows and Linux. The platform is the window chrome's OS (`data-os`), or the
browser's in the web build. Every platform has the same keys. A browser needs the keys of `tab:…` and `window:close` for
its own tabs, so only the desktop app has them (T17.W3a). A shortcut with `ctrl` takes the Control key on macOS too; the
window handles it, not the native menu.

| Id                       | Title                      | macOS                       | Windows and Linux          |
| ------------------------ | -------------------------- | --------------------------- | -------------------------- |
| `go:mocks`               | Routes                     | ⌘1                          | Ctrl+1                     |
| `go:history`             | History                    | ⌘2                          | Ctrl+2                     |
| `go:traffic`             | Traffic                    | ⌘3                          | Ctrl+3                     |
| `go:simulate`            | Simulate                   | ⌘4                          | Ctrl+4                     |
| `go:data`                | Data                       | ⌘5                          | Ctrl+5                     |
| `go:content`             | Content                    | ⌘6                          | Ctrl+6                     |
| `go:runner`              | Requests                   | ⌘7                          | Ctrl+7                     |
| `go:home`                | Workspace                  | ⌘0                          | Ctrl+0                     |
| `go:settings`            | Settings                   | ⌘,                          | Ctrl+,                     |
| `go:agents`              | Agents                     | —                           | —                          |
| `go:share`               | Share                      | —                           | —                          |
| `view:toggle-routes`     | Show or hide routes        | ⌘B                          | Ctrl+B                     |
| `tab:close`              | Close tab                  | ⌘W (desktop app)            | Ctrl+W (desktop app)       |
| `tab:next`               | Next tab                   | ⌃Tab (desktop app)          | Ctrl+Tab (desktop app)     |
| `tab:previous`           | Previous tab               | ⌃⇧Tab (desktop app)         | Ctrl+Shift+Tab (desktop app) |
| `window:close`           | Close window (desktop app) | ⇧⌘W                         | Ctrl+Shift+W               |
| `backend:start-stop`     | Start {name} / Stop {name} | ⇧⌘S                         | Ctrl+Shift+S               |
| `backend:restart`        | Restart {name}             | —                           | —                          |
| `backend:change-port`    | Change port…               | —                           | —                          |
| `backend:connect`        | Connect a device (QR)…     | —                           | —                          |
| `backend:share`          | Share a link…              | —                           | —                          |
| `backend:copy-address`   | Copy base URL               | —                           | —                          |
| `backend:show-in-finder` | Show in Finder; Show in File Explorer (Windows); Show in file manager (Linux) | — | — |
| `backend:stop-all`       | Stop all backends          | —                           | —                          |
| `backend:new`            | New backend…               | ⌘N                          | Ctrl+N                     |
| `backend:open-folder`    | Open folder…               | ⌘O                          | Ctrl+O                     |
| `backend:import`         | Import an API file…        | —                           | —                          |
| `go:help`                | Help                       | F1                          | F1                         |
| `app:help`               | Help for this screen       | ⇧⌘/                         | Ctrl+Shift+/               |
| `app:shortcuts`          | Keyboard shortcuts         | ⌘/                          | Ctrl+/                     |
| `app:search`             | Search and actions         | ⌘K                          | Ctrl+K                     |
| `app:appearance:system`  | System                     | —                           | —                          |
| `app:appearance:light`   | Light                      | —                           | —                          |
| `app:appearance:dark`    | Dark                       | —                           | —                          |
| `open:{path}`            | Open {name}                | —                           | —                          |
| `docs`                   | Documentation              | —                           | —                          |
| `app:whats-new`          | What's new                 | —                           | —                          |
| `app:about`              | About Mockrain             | — (app menu)                | — (end of Help)            |

Native roles are not in the palette; the OS gives them their keys.

| Role                | macOS                          | Windows                  | Linux                    |
| ------------------- | ------------------------------ | ------------------------ | ------------------------ |
| `native.hide`       | Hide Mockrain (⌘H), app menu   | —                        | —                        |
| `native.quit`       | Quit Mockrain (⌘Q), app menu   | Exit, end of File        | Quit (Ctrl+Q), end of File |
| `native.undo`/`redo`| Undo, Redo (⌘Z, ⇧⌘Z)           | —                        | —                        |
| `native.cut` … `selectAll` | Cut, Copy, Paste, Select all | the same            | the same                 |
| `native.minimize`   | Minimize (⌘M)                  | Minimize                 | —                        |
| `native.maximize`   | Zoom                           | Maximize                 | —                        |

`tab:…` act on the tabs of the page that shows: Routes and Requests say how many they have, and what to do, with
`useTabCommands` (`hooks/tabCommands.ts`). While a page asks about unsaved edits it says 0, so a second ⌘W does nothing.

The places take their keys from `yard/places.ts`: ⌘1 to ⌘7 in the bar's order, ⌘0 and ⌘, for two pages of More (T17.W2). `commandMenu.ts` turns commands into the menus of the header and the bar. The Help
menu contains contextual Help, the API documentation link and Keyboard shortcuts. Documentation uses `openDocs(path, 'swagger')` on a running backend.

Home, Search, Appearance and backend destinations are always
available. Show or hide routes needs Routes of a running backend. Places require an open backend and `available()` access. Start/Stop
requires management permission and no pending engine operation; Restart also
requires a running backend. Connect (the one QR entry) requires an open backend, Copy base URL a
running backend, and Show in Finder the desktop app. Stop all stops running
backends the user can manage, including from Home. Desktop creation/opening is
always available; web creation keeps the owner rule and opening uses the existing
web dialog.

`executeCommand` rechecks availability and modal ownership. Disabled results stay
visible with their reason in the palette and native menu. Backend addresses use
the local scheme/port or the team server's public origin. Failures reach the
shell's toasts. Standard Edit, Window and app operations use native Tauri roles and stay
outside the palette, preserving operating-system editing behavior.

`menu.ts` builds Mockrain, File, Edit, View, Backend, Window and Help, omitting
empty groups. Appearance is a View submenu; all non-role ids also appear in the
palette. Web mode has no in-page menu bar. A command can have a second key, `also`:
Help has F1. A menu shows only the first key. Once native accelerators are installed,
the keyboard handler leaves the first key to the OS and keeps handling the second one.
Help for this screen uses the current place, or Connect while its sheet is open. Help can open above Connect and
yields to other dialogs.

Quick open (⌘K, T17.W5) has the routes of the backend first (`findRoutes.ts`: every word is a part of the method, the path
or the summary), then places and actions, then the guide, and New route is always its last line. Eight routes show before
a person types, and up to twenty after. `Send GET /products` comes with a typed word only.

On macOS a shortcut needs ⌘ without ⌃; on Windows and
Linux it needs Ctrl and not the Windows or Super key. Dialogs, IME composition and key
repeats yield to their owner.

### Menus per platform (T17.C16)

`createRegistry` builds the menu for the platform in the context, and the menu and the
palette list the same command ids on every platform (`registry.test.ts` checks all three).

- **macOS:** the menu bar has the Mockrain app menu (About, Hide, Quit), then File, Edit,
  View, Backend, Window and Help.
- **Windows:** the window's menu bar has no app menu. Exit closes File and About closes Help.
  Edit has Cut, Copy, Paste and Select all; Undo and Redo stay with the text field, because
  Tauri's Windows menus cannot hold those roles.
- **Linux:** the same as Windows, but File ends in Quit (Ctrl+Q). Linux menus have no Quit,
  Hide, Minimize or Maximize role, so `menu.rs` adds Quit as an ordinary item that exits the
  app, and the title bar keeps the window buttons.

`menu.rs` also drops any role a platform cannot show, so an old model cannot add an empty
item, and it never opens a menu with a separator.

`useAppearance` keeps the existing `studio.theme.v1` preference key. With nothing
saved the app opens dark, because Night Yard is dark first; System, Light and Dark
are all saved once chosen, and System follows the OS.

The Rust tray shows a disabled fleet count and every backend's state and port,
with Start/Stop on its row. Starting rows cannot be toggled. Stop all, Open
Mockrain and Quit follow. The tray is the same menu on all three: the macOS menu bar
extra, the Windows notification area and the Linux status area (where a click always
opens the menu). Its last item says Exit on Windows and Quit elsewhere. The existing toggle events and three-second refresh
remain; per-backend Copy base URL is omitted from the tray, while the palette and
Backend menu provide it for the selected backend.

Verification covers exact ids, unique shortcuts, live permission checks, disabled
explanations, menu/palette parity, native accelerator ownership, keyboard routing,
appearance persistence, native menu mapping and tray state/count labels, and, per
platform, the shortcut map, ⌘ and Ctrl labels and matching, the menu shape and the Quit item.
