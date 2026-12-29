# The window

The Sky window has a draggable header above the open place. The guide opens beside it or over it on narrow screens.

- `signalStore.ts`: where the window is: Home, a place of a backend, or a page of More; with the recent backends and each backend's last place. It is kept in local storage as version 5, with the open routes, the width of their tree and the line above the response. Versions 4, 3 and 2 and `studio.ui.v1` are read once, so a window saved before opens the same place of the same backend. Failed storage reads or writes never block navigation.
- `places.ts` defines the visible order and preserves the original keyboard digits across the window and native menus.
- `useNavigation.ts`: every way to go somewhere (`go`, `open`, `openSettings`), and the question about unsaved work before a screen closes.
- `bar/Bar.tsx` moves the rightmost places into More at smaller widths. Arrow keys, Home and End move focus.
- `WindowMenu.tsx`: a button of the header or the bar that opens a menu, and closes it when pressed again.
- `header/Header.tsx` holds navigation, Connect, Quick open, appearance and account actions above the current backend controls. Home uses the most recent backend. macOS reserves space at the left for its window controls.
- `status/StatusBar.tsx`: the header details (T17.W2): the calls since the backend started (opens Traffic), the delay (opens Simulate), the unsaved drafts, the keys that send, and Help. Only a running backend has a number and a delay, and without a backend there is only Help. Each part asks the engine by itself every five seconds. The drafts are `useDraftCount` (edits that wait) plus `useOpenEditors` (edits that close with their screen). `⌘ Enter to send` shows on Requests only, because no other place sends with it yet.
- `BackendState.tsx`: the word and the shape of each state, and `stateLine`, "Running · :8443".
- `Home.tsx`: Home (T17.W7), with the first tasks of Get started and the devices of this computer. `BackendRow.tsx` is one backend: its state, its address, Stop, the next step and the ⋮ menu (`useBackendMenu.ts`). Under it come an error with Use port, the log of a backend that stopped by itself, and the answer of a sample request.
- `nextStep.ts`: which step a backend is on: Start, Send a sample request, Connect your app. It chooses the request to send, a GET that needs no value, sign-in or key, else `/__health`. That a backend answered is kept in `mockrain.sampled` on this computer, by its path, and goes when the backend is made again or removed.
- A new backend stays in Home with the focus on Start (`showNew` in `useNavigation.ts`). An opened or imported one shows its routes. After Remove from list the next row has the focus, or the title.
- `ConnectSheet.tsx`: Connect (T17.W5). The base URL with Copy base URL is above the tabs, from `hooks/useBackendAddress`, like every Copy base URL. Your app has the addresses (`lib/addresses`), the snippet and the QR codes; Devices is `DevicesPanel`, Share a link is `share/SharePanel`, and AI agents is `ConnectAgents` of `AgentsScreen.tsx`. A team server has one public address and no tabs. A stopped backend has no address.
- `ShortcutList.tsx`: the shortcuts of this computer from the registry, for Help and the Keyboard shortcuts dialog.
- `useRouteResults.ts`: the routes of Quick open (T17.W5), from the backend that places open on.
- `Window.tsx`: puts the parts together: the queries, the commands and what they do, the notices, the dialogs, profile and sign-out, and the role. Parts that ask the engine again and again are small components of their own, so the window does not draw again with them.
- `header/SimulationPill.tsx` shows Normal or the active simulation summary. Admins can set a delay or go back to normal with Undo. The panel shares the settings cache and mutation functions with Simulate.
- `BackendOnly.tsx`: wraps a place that reads the engine's admin API; a stopped backend gets one sentence instead.
- `coverage.ts`: where each tab of the old `shell/BackendView` and each old Settings section lives now (T17.D5; the view and most of `tabs/` are deleted, so each old file named there is a record), with its Night Yard screen ID, the features still without a home and the screens that wait for later phases. `coverage.test.tsx` opens the window and finds each home.
- `yard.css`: the grid of the window (`head`, `bar`, `main`, `status`) and the styles of the pages. Each part has its own file: `header/header.css`, `bar/bar.css`, `status/status.css`. No window buttons are drawn by React.

## Interim page boundary

Every place now draws its own screen. Content draws its own place, `content/ContentPlace` (T17.D2): the section list, Tables, Users and tokens, Media and Content. Requests draws `requests/RequestsScreen`, Traffic draws `traffic/TrafficScreen` (T17.D3), and Mocks draws `mocks/MocksScreen` (T17.D1, E1 and E8), all inside `BackendOnly`. Settings has its own page (`settings/SettingsPage`, T17.D4), whose certificate, port and backup parts also work while the backend is stopped. Routes shows the tree of folders (`mocks/RouteTree`, T17.W3a) with a context menu (Send, Duplicate, Copy URL, Copy as cURL, Delete with Undo) and the open routes in tabs (`mocks/useRouteTabs`), each with its own unsaved edits (`mocks/drafts.ts`). At 940 px and below, the tree opens over the page. The active tab shows `mocks/RouteDetail` (T17.W3b): the address with Send (`components/AddressLine`), the views of the request (`components/ViewTabs`) and the last response (`mocks/LastResponse` in `components/ResponsePanel`), with a line between them that can be moved. Params, Headers and Body (`mocks/CallViews`) are the call that Send sends. The call and its response are kept in memory for as long as the tab is open (`mocks/useCalls`), never on disk. ⌘↵ sends from every view (`hooks/sendCommand`). Above the views, `mocks/ActiveResponse` (T17.W3c) has one button per response: Normal, the route's own, then Not found, Rate limited and Server error. A click pins it (`PUT /scenarios/:id`) with Undo; `mocks/choices.ts` has the order, the names and the sentences. Mock response (`mocks/MockResponse`) edits one response: the line with status, delay, headers, conditions and what comes after, then the JSON editor with its state in words (`lib/jsonProblem` says where it breaks). `mocks/useResponses` keeps the draft, `mocks/useResponseActions` saves one response of it, and `mocks/useSaveRoute` is the only way a route is saved: it merges the draft with the route as it is now, and `lib/keepRoute` keeps every field and its order. Rules (`mocks/RequestTab`, `mocks/RuleFields`) is what a request must look like, with what was wrong in the last one (`mocks/LastRequest`). Settings (`mocks/RouteForm`, `mocks/RouteFields` with `TableFields` and `LiveFields`) is everything else, for every kind, with an example of the response (`mocks/RoutePreview`). `coverage.ts` lists each setting of the engine with its place, and `routeSettings.test.tsx` compares that list with the engine's schema. Calls that the app sent itself are marked in the list From your app and not counted (`mocks/ownCalls`). The old `shell/BackendView` and its tabs are gone (T17.D5). Four files of `tabs/` stay because live screens still use them: `ContentTypeDialog` (Content's type dialog), the `Thumb` of `Media` (Media and the media picker), `ExportMenu` (Mocks) and `ImportDialog` (New backend from an API file). Those pages still require a running admin API and show one plain running-required sentence while stopped. The notice explains this with its own Start action. Places use 20px 24px 32px padding, or 16px below 960px. The stopped/error notices and Change port navigation are present; editing a stopped backend and an offline port editor require the subsequent page work. No engine behavior is changed to circumvent that boundary.

C10 removes the Studio shell and its tests. The v1 storage key and parsing remain in `signalStore.ts`, covered by migration tests. The shared engine-action hook stays in `hooks/`. C11 replaces the legacy command destinations with the Signal registry; see `../commands/README.md` for commands and shortcuts. Tabs now offers underline and segmented variants without preview state.

## Simulate

`simulate/SimulateScreen` (T17.W5) has no draft and no save bar. A change goes through `useSimulationChange`: it reads both settings pages, makes the change on them (`changes.ts`) and writes the page that changed, because a write replaces a whole page. Its notice has Undo, which takes back only that change. A number that a person types is saved with Enter or when they leave it (`Typed.tsx`). The parts are `ReadSection` and `ReadFold` of `ui/ReadPage`, which Help uses too. The session mode is in Settings, Sign-in and OAuth.

## Verification

Run app `typecheck`, `lint`, `test`, and `build:web`; engine `test`; Rust `cargo check` and fleet tests; and `node scripts/{brand.mjs --check,check-boundary.mjs}` from the root. Shell tests cover navigation/persistence/migration, place roles, the header, the bar and the header details, Home row actions, Connect addresses and window notices/account permissions.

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
