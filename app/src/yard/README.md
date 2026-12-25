# The window

The window (T17.W2) has a header, a bar of places at the left, the open place, and a status bar. `shell/App` renders `Window`; `main` still wraps it in `WebGate`.

- `signalStore.ts`: where the window is: the Workspace, a place of a backend, or a page of More; with the recent backends and each backend's last place. It is kept in local storage as version 3. Version 2 and `studio.ui.v1` are read once, so a window saved before opens the same place of the same backend. Failed storage reads or writes never block navigation.
- `places.ts`: `BAR` and `MORE` are the lists of places, each with its name, icon and key. The bar, More, Quick open, the menu and the shortcuts are all made of them, so a place is added there and in `PlaceView.tsx`. `PLACE_GUIDE` names the guide page of each. `canEditSettings` makes Settings view-only below admin (T17.D4).
- `useNavigation.ts`: every way to go somewhere (`go`, `open`, `openSettings`), and the question about unsaved work before a screen closes.
- `bar/Bar.tsx`: the bar of places (T17.W2), 80 px wide, with an icon over each name. It holds `BAR` from `places.ts`, a line after Simulate, then More and Help. More is a menu made of `MORE` and the registry's commands (`commands/commandMenu.ts`). The arrow keys, Home and End move focus. In a window lower than 720 px the buttons get smaller, so all nine fit in 600 px. Up to 740 px wide it is a row under the header that scrolls sideways.
- `WindowMenu.tsx`: a button of the header or the bar that opens a menu, and closes it when pressed again.
- `header/Header.tsx`: the header (T17.W2): the wordmark, Show or hide the routes (only where there is a list to hide), the backend's name (`BackendMenu`), its state (`StatePill`), the simulation, Quick open, Connect, light or dark, and in the web dashboard with accounts the person (`AccountMenu`). Every button runs a command of the registry through the window's `run`, so an error shows in one place, and what cannot run now says why. Its empty parts drag the window. On macOS it leaves 86 px for the window buttons. On the Workspace and the pages of More no backend is open, so it says "All backends" and has no state and no Connect. When room is short Quick open gives way first, then the name.
- `status/StatusBar.tsx`: the status bar (T17.W2): the calls since the backend started (opens Traffic), the delay (opens Simulate), the unsaved drafts, the keys that send, and Help. Only a running backend has a number and a delay, and without a backend there is only Help. Each part asks the engine by itself every five seconds. The drafts are `useDraftCount` (edits that wait) plus `useOpenEditors` (edits that close with their screen). `⌘ Enter to send` shows on Requests only, because no other place sends with it yet.
- `BackendState.tsx`: the word and the shape of each state, and `stateLine`, "Running · :8443".
- `Home.tsx`: the Workspace, one card per backend with its port, state, folder, Start or Stop, Open, Traffic and Settings, and a More actions menu; a three-step checklist derived from actual backend/recent state, and available simulators. The list omits CA trust until phase F adds detection.
- `ConnectSheet.tsx`: Your app addresses, Copy controls and the phone address QR. Local addresses reuse `lib/addresses`; team mode uses its public origin. Stopped backends have no live addresses. No tab strip or framework snippet is shown.
- `Window.tsx`: puts the parts together: the queries, the commands and what they do, the notices, the dialogs, profile and sign-out, and the role. Parts that ask the engine again and again are small components of their own, so the window does not draw again with them.
- `header/SimulationPill.tsx`: the second pill of the header (S3, X5), there while a running backend simulates anything (`settings/simulate` says what). `header/useSimulation.ts` reads `GET /settings/network` and `/settings/faults` every five seconds; the status bar uses it too. The pill opens a panel with what is simulated, Open Simulate and, for admins, Turn off with Undo. It cannot be hidden. Below 960 px it is an icon and a number, with the full text as its name.
- `BackendOnly.tsx`: wraps a place that reads the engine's admin API; a stopped backend gets one sentence instead.
- `coverage.ts`: where each tab of the old `shell/BackendView` and each old Settings section lives now (T17.D5; the view and most of `tabs/` are deleted, so each old file named there is a record), with its Night Yard screen ID, the features still without a home and the screens that wait for later phases. `coverage.test.tsx` opens the window and finds each home.
- `yard.css`: the grid of the window (`head`, `bar`, `main`, `status`) and the styles of the pages. Each part has its own file: `header/header.css`, `bar/bar.css`, `status/status.css`. No window buttons are drawn by React.

## Interim page boundary

Every place now draws its own screen. Content draws its own place, `content/ContentPlace` (T17.D2): the section list, Tables, Users and tokens, Media and Content. Requests draws `requests/RequestsScreen`, Traffic draws `traffic/TrafficScreen` (T17.D3), and Mocks draws `mocks/MocksScreen` (T17.D1, E1 and E8), all inside `BackendOnly`. Settings has its own page (`settings/SettingsPage`, T17.D4), whose certificate, port and backup parts also work while the backend is stopped. Mocks shows the Routes list with hits and last status from the engine's stats, a context menu (Send, Duplicate, Copy URL, Copy as cURL, Delete with Undo) and the selected route beside it, `mocks/RouteDetail` (E2): Request, Responses, Try it and Checks in the fixed, segmented `Tabs`. Request (`mocks/RequestTab`) is rebuilt and saves a fixed response's request headers, example body and Needs sign-in through `PUT /endpoints/:id`; its Fields from link opens the collection's table in Content (Window passes `ContentPlace` an `initialTable`). Responses (`mocks/ResponsesTab`, E3) is rebuilt: Your app gets (the matching scenario or always one, through `/scenarios/:id`), the scenario chips with status and delay that ⌥↑ ⌥↓ or dragging reorder, presets from the built-ins, and the selected scenario's conditions, Then hand-over, status, delay, body and headers, or Normal (a collection's table settings with a preview, a fixed response's status, headers and body), saved as a draft through `PUT /endpoints/:id`. The old `shell/BackendView` and its tabs are gone (T17.D5). Four files of `tabs/` stay because live screens still use them: `ContentTypeDialog` (Content's type dialog), the `Thumb` of `Media` (Media and the media picker), `ExportMenu` (Mocks) and `ImportDialog` (New backend from an API file). Those pages still require a running admin API and show one plain running-required sentence while stopped. The notice explains this with its own Start action. Places use 20px 24px 32px padding, or 16px below 960px. The stopped/error notices and Change port navigation are present; editing a stopped backend and an offline port editor require the subsequent page work. No engine behavior is changed to circumvent that boundary.

C10 removes the Studio shell and its tests. The v1 storage key and parsing remain in `signalStore.ts`, covered by migration tests. The shared engine-action hook stays in `hooks/`. C11 replaces the legacy command destinations with the Signal registry; see `../commands/README.md` for commands and shortcuts. Tabs now offers underline and segmented variants without preview state.

## Verification

Run app `typecheck`, `lint`, `test`, and `build:web`; engine `test`; Rust `cargo check` and fleet tests; and `node scripts/{brand.mjs --check,check-boundary.mjs}` from the root. Shell tests cover navigation/persistence/migration, place roles, the header, the bar and the status bar, Home row actions, Connect addresses and window notices/account permissions.

## Accessibility

The bar is a `nav` named Places; the open place uses `aria-current="page"`. The status bar is a `footer` named Status.
Focus order follows header → bar → page (`main`) → status bar, with one `h1` per page.
The backend's name, the state, More and the account are menus: arrow keys, Home, End and a letter move, Escape closes.
State shapes have names; notices use `status`, and errors use `alert`.
Icon buttons and inputs require accessible labels; placeholders alone are insufficient.
Every interactive control uses the token `:focus-visible` ring in both themes, including portalled overlays.
Connect, the palette, Shortcuts and context menus contain focus, close on Escape and restore the opener.
Reduced motion disables transitions and animations app-wide. Muted text uses the contrast-tested tokens
without opacity fading (disabled controls remain visually disabled).

`ShortcutsSheet` (A12) reads command titles, menu groups and shortcut labels from the registry,
including menu aliases. Only the four general Lists hints are static. Open it with Command+/ on Mac
or Control+/ elsewhere, or choose Keyboard shortcuts in the palette or native Help menu.
Tests use Testing Library roles, names and keyboard interactions; no axe dependency is installed.

C15 moved the shell folder from `signal` to `yard`, renamed its stylesheet to `yard.css` (loaded once, from `main.tsx`), and removed five style rules nothing used (`.signal-sub`, `.signal-count`, `.signal-disclosure`, `.signal-side-foot`, `.signal-small`). The `signal-` class names, `signalStore.ts` and the `studio.*` storage keys keep their names so saved state still loads. `lib/renamedStorage.ts` moves settings saved under the app's earlier name to `mockrain.*` keys at launch.
