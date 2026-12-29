# WS17: Mockrain (the Local Backend app, v2)

Status: **Phase A done. Phase B done. Phase C is built and merged on the round 4 design, Signal (amendment 63). On 2026-12-11 the owner replaced Signal with round 5, Night Yard (amendment 64): Night Yard is the design of record, phase C is reworked to it by T17.C12–C16, and phases D–L are planned against it. 1.0 targets macOS, Windows and Linux, unsigned, on free services only.**

**Since 2026-12-25 the design of record is Familiar (`designs/8-familiar.html`, [ADR-023](../../adr/023-familiar-workspace.md)). The work left for 1.0 is phases W, N and K, then the usability check J9.**

## Goal
Turn the Local Backend into **Mockyard** (renamed **Mockrain** on 2026-12-19), a standalone, production-ready desktop app that any developer can use with any framework. Mockyard runs local backends, mocks and CMS content. It sends requests like Postman. AI agents drive it over MCP. Backends can be shared with a public link. It lives in this monorepo until it moves to its own repository.

## Decisions
- **2026-11-24 (owner):** the round 1 designs (Workbench, Console, Inspector) are rejected. The new designs follow Postman's familiar layout.
- **2026-11-24 (owner):** every feature in `research.md` is in scope ("all features now"), the Now and Next items alike. The Skip items stay skipped.
- **2026-11-24 (owner, round 2 and 3 feedback):**
  - Home is the start screen.
  - Projects open as top-level tabs, and several can run at once.
  - Actions are selection-based: no hover-revealed buttons. Each item also has a context menu and keyboard shortcuts.
  - The layout stays simple.
  - A Devices view shows each simulator, emulator, physical device and browser with its CA trust state.
  - The app is framework-agnostic.
  - Colours use the soft slate palette (`#485E78` family).
- **2026-11-24 (owner): any of the three round 3 directions is acceptable. Claude picked 2 · Studio** (`designs/2-studio.html`):
  - The endpoint tab is a split view: Mock on the left, Try on the right (the full Postman request builder), and Recent hits at the bottom.
  - The sidebar has the bands Build · Test · Observe · System.
  - It also takes two parts of the other directions: Familiar's option to show the Mock pane full width on narrow windows, and Hub's right context bar (closed by default).
- **2026-11-24 (owner): new name.** The app is not tied to one framework's template, so Claude chose **Mockyard**.
  - **Availability:** the name `mockyard` and the `@mockyard` scope were both free on npm, and GitHub had only five small repos with the name.
  - **Phase B scope (advisor-reviewed, 2026-11-29):** because the name is a placeholder, phase B renames only the display layer. Wire contracts and persisted identifiers stay frozen until the final-name gate (T17.K0). This changes the earlier T17.B1, which renamed the env vars and the bundle id now.
  - **Working name only (owner, 2026-11-29):** "any name for now, I will change it later". Mockyard is a placeholder. The owner still has to confirm the final name, the domain and the trademark check before the first public release (phase K), because they set the bundle id. Other candidates checked: Localyard, Stubyo, Stubzy, Mockhive, Mockpad, Stuntly, Pretendly.
- **2026-11-24 (owner): new feature, share links.** A backend can be shared with people who are not on the same network, the way VS Code forwards ports (phase I).
- **2026-11-24 (owner): the app moves to its own repository soon.** Phase L prepares the move. Until then, nothing in the app may import from `template/` or depend on packages that only the original monorepo has.

- **2026-12-01 (owner): round 4, Signal, replaces Studio** (`designs/4-signal.html`, amendment 63). It follows an unslop review of the built Studio shell (`reviews/2026-12-01-studio-unslop-review.md`, scored 15/24): too crowded (21 sidebar sections, 13 of them "soon", 5 placeholder footer drawers, piling preview tabs), Try it response below the fold, and several untrue labels.
  - **Approved look:** a native Mac app. Traffic lights sit in a unified toolbar, with a translucent source-list sidebar, the macOS system font (SF Pro, SF Mono for code), Mac segmented controls, and filled accent selection with white text.
  - **Approved palette:** Harbor (calm blue). Accent `#2D5F8E` (dark `#8EB8E2`, selection `#2F5F8E`), page `#F2F5F8` / `#151B22`. Status green, amber and red always come with a word and a shape. The slate `#485E78` palette above is replaced.
  - **Navigation:** the sidebar holds Home, then each backend with its state, then five places under the open backend: Endpoints, Requests, Data, Traffic, Settings. Connect is a sheet with four tabs: Your app, Devices, Share a link, AI agents. There are no project tabs, workbench tabs, footer drawers or right bar. Every Studio section has a mapped home (the design's Coverage table).
  - **Endpoints:** each endpoint has four tabs: Request, Responses, Try it, Checks.
    - **Request** says what the endpoint accepts: params, headers and body.
    - **Responses** holds the scenarios. Each scenario pairs request conditions ("When the request…") with a response: status, delay, headers and body.
    - **Your app gets** chooses between the matching scenario and always one scenario.
    - **Try it** shows the request beside the response.
    - The UI word is "response", never "answer".
  - **Review method:** every screen has a stable ID (A1–A19, E1–E16, R1–R11, D1–D11, T1–T7, S1–S10, C1–C4, X1–X6). The page's Coverage table maps all 64 spec tasks to screens, and phase tasks below cite those IDs as their acceptance reference.
  - **Still open, built as shown unless the owner changes them:**
    - Requests is a fifth place.
    - MCP setup is a Connect tab.
    - There is no notification bell.
    - Windows and Linux builds use the same layout with their own window buttons.
    - The research-only features (gRPC and MQTT, breakpoints, compare two requests, AI-written mocks, WireMock and Hoppscotch formats, a black theme) stay out.
  - **Frozen names stay** until T17.K0 (done on 2026-12-19): the headers, environment variables, data folder and API key prefix.

- **2026-12-11 (owner): round 5, Night Yard, replaces Signal** (`designs/5-night-yard.html`, amendment 64). The round 4 design is superseded; Signal's decisions stay on the record as history. Night Yard is the identity, the component library and the screens delivered on 2026-12-10, and it is dark-first.
  - **Platforms:** 1.0 ships on macOS, Windows and Linux. Every screen is specified with three window chromes, and no private API is used (`macOSPrivateApi` stays off; the window is opaque on all three).
  - **Free only:** no paid service, no paid signing, no paid hosting. The consequence is recorded rather than assumed: builds ship unsigned, with a documented first-launch step on macOS and Windows, and CI runs one job per OS on free minutes, where a public repository is the free path.
  - **Theme:** Night Yard ships dark and light tokens. Dark is the default and light is a first-class switch; both must pass the AA contrast tests. The earlier "a black theme stays out" line is void.
  - **The five Signal defaults are accepted** (Requests as a fifth place, MCP setup as a Connect tab, no notification bell, Windows and Linux share the layout, the research-only features stay out), except that "compare two requests" stays out until after 1.0.
  - **Share links:** the default provider is Cloudflare quick tunnels, behind the pluggable `ShareProvider` interface. The owner's own relay stays an option for team mode.
  - **Usability test:** the owner plus work colleagues who have not used the app (T17.J9).
  - **Repository:** it may be created before the final name is chosen and renamed later. The frozen identifiers above still wait for T17.K0.
  - **Remaining screens (2026-12-12):** the 51 screens Night Yard named but did not draw are in `designs/6-night-yard-screens.html` (IDs in `designs/screen-ids-night-yard.md`); I2 and I3 wait with phase I.

- **2026-12-25 (owner): Familiar replaces Studio 2** (`designs/8-familiar.html`, [ADR-023](../../adr/023-familiar-workspace.md)).
  - Every place stays and gets the new look. The bar holds Routes, History, Traffic, Simulate, Data, Content, Requests
    and Help. Workspace, Agents, Share, Settings, What's new and About open from More and from Quick open.
  - Routes open in tabs. The rule "one place and one item at a time" ends for them.
  - Mockrain will replace the fake backend of the React Native template, once it is on npm (phase N). It does not
    replace the template's real server.

## Product rules (every phase)
- **Native desktop UI:** desktop density (13 px base text), the design's tokens in dark and light, WCAG AA contrast, visible focus, and each platform's own controls. The design ships its own display and text faces, so SF Pro is never required for correct layout; Windows and Linux fall back to `Segoe UI` and `Cantarell`/`Ubuntu`. Familiar API-client habits stay: request above or beside response, method labels, and ⌘↵ on macOS (⌃↵ on Windows and Linux) to send.
- **Free only:** a feature that would need a paid service, a paid signing certificate or paid hosting does not ship in 1.0 unless the owner says otherwise (amendment 64).
- **Actions:** selection-based actions, plus a context menu, keyboard shortcuts and Undo toasts. No hover-only controls.
- **Tabs only for routes:** each open route has a tab that can be closed (Familiar, 2026-12-25). Nothing else opens tabs. Every backend remembers its last place and its open tabs. Features that are not built yet are not shown (no "soon" placeholders).
- **Words:** "response", never "answer". Labels say what is true (for example a stopped backend shows its configured port).
- **Compatible:** the existing backend folders (`backend.json`, `handlers/`, `seed/`, `.data/`) and the engine's admin and public APIs stay compatible. Existing users' backends open without changes.
- **Safe for agents:** every AI-agent write goes through the same permission and snapshot rules as the UI.
- **Every feature teaches itself ("guide kit", phase J defines it, every phase uses it).** A feature is not done until it ships with all of these:
  1. an empty state that says what the feature is for, with one primary action and a "Learn more" link
  2. a guide page in `guide/` (see phase J)
  3. a ⌘K search entry for its main actions and its guide page
  4. a one-line contextual tip shown the first time its screen opens (dismissible)
  5. `?` help on any setting that isn't obvious
  6. its MCP `docs` entry
  
  Phases C–I add the components and content for their own features. Phase J adds the onboarding, tours, the sample project, the docs site and the usability test.
- **Contracts first:** each phase starts by fixing its contracts (types, schemas, admin API routes) and tests, then builds the UI. One PR per phase, small commits, and docs in the same PR (amendments 52 and 53).

## Information architecture (Signal, approved 2026-12-01; superseded by Night Yard, amendment 64)
The reference for the current design is `designs/5-night-yard.html` (amendment 64). Night Yard must supply a stable screen-ID set and a Coverage table mapping every task in phases C to J to a screen, as Signal's table did. Until that table lands, phases D to J take engine-side work only (T17.D0 and the engine halves of E, F, G and H); no screen work starts against the Signal mapping below.
The Signal mapping is kept as history. Its reference was `designs/4-signal.html`, with screen IDs in brackets. Everything under this heading is Signal's and is superseded: the window rule below in particular is replaced by T17.C13 (three chromes, opaque on all three, no macOS-only window effect in the shared layout).
- **Window:** a native Mac window, made with Tauri `titleBarStyle: "overlay"`, `trafficLightPosition` and the `sidebar` window effect.
  - The traffic lights sit in the sidebar's top strip.
  - The web dashboard (`npx mockrain web`) shows the same layout with a solid sidebar and no traffic lights.
- **Sidebar (source list):**
  - Home.
  - "Backends": one row per backend, with its state shape (● running, ◆ could not start, ○ stopped) and a disclosure arrow.
  - The open backend shows its five places: Endpoints, Requests, Data, Traffic and Settings, with counts.
  - "New backend" at the bottom.
  - Right-clicking a backend opens its actions (A10).
  - The sidebar hides with ⌃⌘S or the toolbar button, and starts hidden in windows narrower than 960 px.
- **Toolbar (52 px):**
  - The sidebar toggle.
  - The place name, with "shop, running on :8443" under it.
  - Start or Stop, and Connect.
  - A search field (⌘K: actions, endpoints, records and guide pages, A11).
  - Help (A13).
- **Home (A7):**
  - The backends, with folder, port and state.
  - Get started, by level.
  - One "Did you know".
  - Devices, with their CA state.
  - The update notice.
- **Endpoints (E1–E16):**
  - A list with hit counts and the last status.
  - The detail tabs: Request (E13), Responses (E2, E3, E15, E16), Try it (E1, E14) and Checks (E4).
  - Endpoint kinds: GraphQL (E5), WebSocket and SSE (E6), Capture (E7).
  - Add endpoint (E8), Import (E9) and Export with the OpenAPI check (E10).
- **Requests (R1–R11):** collections stored as files, the builder, environments, cookies, history and the runner.
- **Data (D1–D11):** tables, users, media, content, content types and snapshots.
- **Traffic (T1–T7):**
  - Every request, marked App, Try, Agent, Shared or Captured.
  - A summary line for the last hour.
  - Spec violations, agent activity with Undo, the server log, and "Send to app" (push, webhook, realtime).
- **Settings (S1–S10):**
  - One page per backend with a section list and one save bar.
  - Sections: server and HTTPS, responses, simulate, sign-in and OAuth, push, webhooks, forward and record, automated tests, team, backup.
- **Connect sheet (C1–C4):** your app, devices, share a link and AI agents.
- **Native menu bar (A18)** and **menu bar icon (A19):** both are driven by the same command registry as ⌘K.

## Phases
Each phase is a branch `ws17/<letter>-<slug>` with one PR. The phase order follows dependencies. Codex implements each phase from a brief, and Claude reviews it and runs native builds and the full checks.

### Phase B: rename to Mockyard and set the boundary (`ws17/b-rename`)
- [x] **T17.B0** Make the name cheap to change later (`brand.json` plus generated constants):
  - `apps/local-backend/brand.json` is the single source for the **display layer**: product name, short name, description, package names, CLI binary, sidecar name, window and tray text, docs title.
  - It also holds a separate `legacy` block for the **frozen layer** (see T17.B1). Those values are not derived from the product name.
  - `yarn brand:apply` **generates** `brand.ts` (imported by the engine and the app) and `brand.rs` constants (read by the Rust side), and patches only files that cannot import a constant: `package.json` files, `tauri.conf.json`, `Cargo.toml`, `index.html`, Docker labels and workflow names. It never search-and-replaces source or test files.
  - Source and tests use the constants instead of string literals for display text.
  - **CI check:** it fails on a hardcoded display name or slug outside `brand.json`, the generated files, specs and the changelog. It does **not** flag the frozen `legacy` identifiers.
  - Done when a test renames the app to a dummy name, runs `brand:apply`, builds, and checks the window title, tray, CLI help, docs title and package names.
- [x] **T17.B1** Rename the **display layer** to Mockyard (a working name; display layer part complete):
  - Package names, Docker and CI names and sidecar-related binaries are renamed at T17.K0.
  - the app name, window title, tray tooltip, HTML title, menus text and About box, CLI help, UI headings, and docs prose
  - the package names (`mockyard` for the engine and `@mockyard/app` for the desktop app, both unpublished) and the CLI binary `mockyard`, with the old CLI name kept as an alias
  - the sidecar name (`mockyard-engine`), changed in all four places together: `tauri.conf.json`, `build.rs`, `engine.rs`, and the SEA scripts
  - a new original app icon (generated by Codex, with alternates)
  - **Frozen until the final-name gate (T17.K0, done on 2026-12-19, names below are the new ones):** the owner was still choosing the real name, so anything that is a contract or locates user data was not renamed then, to avoid breaking it twice:
    - the bundle identifier `dev.mockrain.app` (changing it orphans the app's `backends.json`) and the `~/.mockrain` folder
    - every `MOCKRAIN_*` environment variable, the `x-mockrain-*` headers, the `mockrain_session` and `mockrain_app_*` cookies, the `mkr_` key prefix, and the `/__health` service id that the Docker smoke test checks
    - the HKDF label and the `mockrain-test-snapshot` kind, which must **never** be derived from the brand
    - what the template imports: the `mobile-app` preset id, `setupMockrainBackend`, the `mockrain` dependency key and import path, and the MMKV key `app.backend-url`
- [x] **T17.B2** Compatibility:
  - Existing `backend.json` files open as they are.
  - The template keeps its dependency key and import path (the `link:` target is renamed, which yarn allows), so `yarn backend`, the test kit and the docs keep working. Update only the user-facing text and the docs.
  - CI is updated.
- [x] **T17.B3** Boundary check: a lint rule and a CI check that fail if `apps/local-backend/**` imports from `template/`, `packages/cli` or any other package of the original monorepo except approved shared configs (eslint, tsconfig, prettier). List what Phase L must copy.
- [x] **T17.B4** ADR `018-standalone-boundary`: the working name and the `brand.json` approach, the scope, the repo move plan, and the compatibility promises. Update the docs and README, and add the commitlint scope `mockyard` (also read from `brand.json`).

### Phase C: design system and app shell (`ws17/c-shell`, PR #70)
**Status (2026-12-01):** T17.C1–C4 were built for Studio on `ws17/c-shell` (draft PR #70) and are not merged. After amendment 63 reaches `main`, that branch rebases onto `main`, and T17.C7–C11 rework it to Signal in the same PR.
**Status (2026-12-11):** C1–C11 are built and merged on Signal. Amendment 64 reworks the design layer to Night Yard through **T17.C12–C16** below; C7–C11 stay ticked as the Signal build they were.
- **Keep:** the C2 components (`ListRow` and `useSelection`, `ContextMenu`, `Toast`, `ConfirmDialog`, `Popover`, `Tooltip`, `EmptyState`, `KeyValueTable`, `CodeEditor`, `SplitPane`, `StatusChip`), the C4 command registry, palette and native menu, `useEngineActions`, and the Home data hooks.
- **Replace:** the Studio token values, `TitleBar`, `Header`, the sidebar bands, `Footer`, `RightBar`, `Workbench`, `SectionPage`, the 21 `sections`, and preview tabs.

**Rules for every C task:**
- The reference is `designs/4-signal.html`, with the screen IDs below.
- Check the Tauri API against current docs (Context7) before using it.
- Push after every commit.
- Docs go in the same commit as the code (amendments 52 and 53).

- [x] **T17.C1** Design tokens from `designs/2-studio.html`. Superseded by T17.C7.
- [x] **T17.C2** Core components with tests. Kept as built.
- [x] **T17.C3** Studio shell. Superseded by T17.C9 and T17.C10.
- [x] **T17.C4** Native menu bar and command registry. Kept, and updated by T17.C11.
- [x] **T17.C5** Keyboard map and the Shortcuts sheet (⌘/, screen A12). Accessibility pass: roles, focus order and screen-reader labels.
- [x] **T17.C6** The guide kit components from T17.J1: loader, `HelpLink`, `Tip`, `HelpIcon`, the Help sheet (A13), ⌘K guide results (A11) and the CI check.
- [x] **T17.C7** Harbor tokens.
  - **Files:**
    - `app/src/design/tokens.css`, `tokens.ts` and `contrast.ts`, with their tests
    - `app/src/design/README.md`
  - **Contract:**
    - Keep the `--md-` prefix and the existing names, and map them as follows:
      - `bg` = page `#F2F5F8` / `#151B22`
      - `panel` = surface `#F9FBFC` / `#1B232C`
      - `inset` = code `#EDF1F5` / `#18202A`
      - `line` = `#D8E0E8` / `#2F3A46`
      - `border` = control `#8593A3` / `#6A7888`
      - `ink` = `#1B2733` / `#E2E8EE`
      - `sub` = muted `#526070` / `#9CAAB8`
      - `accent` = `#2D5F8E` / `#8EB8E2`
      - `on-accent` = `#FFFFFF` / `#12202E`
      - `wash` = accent-soft `#E2EBF4` / `#23344A`
      - `green` = `#2B7049` / `#7FCB9C`
      - `amber` = `#8A5E0B` / `#E3B866`
      - `red` = `#B03A2E` / `#F0948A`
    - Add these tokens:
      - `raised`: `#FFFFFF` / `#222C37`
      - `sel`: `#2D5F8E` / `#2F5F8E`
      - `on-sel`: `#FFFFFF` / `#FFFFFF`
      - `sidebar`: `rgba(232,238,245,.72)` / `rgba(28,40,56,.62)`
      - `track`: `color-mix(in srgb, var(--md-ink) 9%, transparent)`
    - Method colours: GET, POST, PUT and PATCH use `sub`; DELETE uses `red`.
    - Fonts: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif`, and `ui-monospace, "SF Mono", Menlo, monospace`. The type scale is 26/17/14/13/12/11 px.
    - Remove the unused `blue` and `purple` tokens.
  - **Done when:**
    - The contrast tests pass AA in light and dark for these pairs: ink/bg, sub/bg, sub/panel, accent/panel, on-accent/accent, on-sel/sel, accent/wash, the status colours on panel and on their soft tints, and border/panel at 3:1.
    - `tokens.ts` and `tokens.css` agree, checked by the existing parity test.
  - **Commit:** `feat(mockrain): switch the design tokens to the Harbor palette`.
- [x] **T17.C8** Native Mac window (screens A7 and E1, the window chrome).
  - **Files:** `src-tauri/tauri.conf.json`, `src-tauri/capabilities/*` (only if a runtime call needs a permission), `app/src/signal/signal.css`, and an ADR `020-native-mac-window`.
  - **Contract:**
    - Window `main` settings:
      - `titleBarStyle: "Overlay"`
      - `hiddenTitle: true`
      - `trafficLightPosition: { x: 18, y: 20 }`
      - `transparent: true`
      - `windowEffects: { effects: ["sidebar"] }`
      - `minWidth: 800`, `minHeight: 600`
    - The toolbar and the sidebar's top strip carry `data-tauri-drag-region`.
    - The page background is transparent behind the sidebar and solid (`bg`) behind the content.
    - Web mode (`isWeb`) uses a solid `panel` sidebar and no traffic-light gap.
  - **Check first:**
    - Whether a transparent window on macOS needs `app.macOSPrivateApi`. If it does, record the trade-off in the ADR and ask the owner before enabling it.
    - What Windows and Linux show: the same layout with the system's own window buttons, and no effect on Linux.
  - **Done when:** on macOS the traffic lights sit in the sidebar strip, the sidebar shows the desktop through it, and the window drags by the toolbar. The owner confirms this with a screenshot, because agents cannot capture the Tauri window.
  - **Commit:** `feat(mockrain): give the window a native Mac title bar and sidebar material`.
- [x] **T17.C9** Signal shell: sidebar, toolbar and places (screens A7, A10, E1 chrome, X1, X2 and X3).
  - **Files:** new `app/src/signal/` (`Window.tsx`, `Sidebar.tsx`, `Toolbar.tsx`, `places.ts`, `signalStore.ts`, `signal.css`, `README.md`), plus `app/src/shell/App.tsx`.
  - **Contract:**
    ```ts
    export const PLACES = ['endpoints', 'requests', 'data', 'traffic', 'settings'] as const;
    export type Place = (typeof PLACES)[number];
    export type Route = { kind: 'home' } | { kind: 'place'; backend: string; place: Place; item?: string };
    export type SignalState = Readonly<{
      version: 2;
      route: Route;
      sidebarVisible: boolean | null; // null = automatic: hidden under 960 px
      expanded: readonly string[]; // backend paths with places shown
      recentBackends: readonly string[]; // capped at 8, newest first
      lastPlace: Readonly<Record<string, Place>>;
    }>;
    ```
  - **Persistence:**
    - The state is stored in `localStorage` under `mockrain.signal.v2`. It is validated on load, and invalid data falls back to the defaults.
    - A one-time migration from Studio state v1 maps `activeProject` to `route` and `recentProjects` to `recentBackends`.
    - Storage failures never block use.
  - **Places that are not built are not shown:** Requests appears with phase E. Each place has an `available(backend, role)` check that also covers team roles.
  - **Sidebar:**
    - Navigation buttons with `aria-current`.
    - ↑↓ move, → expands, ← collapses, ↵ opens.
    - The backend context menu (A10) opens on right-click and on ⇧F10.
    - The state shape always has a screen-reader label.
  - **Toolbar:**
    - The title, and a subtitle with the backend name and its state and port.
    - Start/Stop through `useEngineActions`.
    - Connect opens the Connect sheet. For now it has only the Your app tab (C1), which carries the old Overview's addresses and QR. The other tabs arrive in phases F, G and I.
    - The search field opens ⌘K.
  - **Ports:** the hub status gets `configuredPort: number`, so a stopped backend shows its port, muted. This is an additive engine field with a test.
  - **Until phase D**, places render the existing pages through `BackendView`: Endpoints to Endpoints, Data to Data, Traffic to Logs, Settings to Settings.
  - **Done when:**
    - The store reducer and migration tests pass.
    - Keyboard navigation and context-menu tests pass.
    - A7, A10, X1 and X2 match the design at 1280 and 800 px, in light and dark.
    - Nothing imports `studio/` any more, except files that C10 deletes.
  - **Commits:** one each for the store, the sidebar, the toolbar, and the wiring.
- [x] **T17.C10** Remove the Studio-only parts.
  - **Delete:**
    - `studio/TitleBar`, `Header`, `Footer`, `RightBar`, `Workbench`, `SectionPage`, `sections.ts`, `sectionText.ts`, `projectStore.ts`, `labels.ts` and `studio.css`
    - their tests
    - the preview-tab code in `Tabs`
  - **`Tabs`:** gains a `segmented` variant, the Mac segmented control used by the endpoint tabs, Connect tabs and similar.
  - **Review fixes:**
    - Remove the legacy global `h3 { text-transform: uppercase }` rule in `styles.css`.
    - Keep "Port unavailable" out of the UI.
  - **Done when:**
    - `grep -r "studio/" app/src` is empty.
    - Lint, typecheck, the full tests, the brand and boundary checks, and the web build all pass.
  - **Commit:** `refactor(mockrain): remove the Studio shell`.
- [x] **T17.C11** Commands and menus for Signal (A11, A12, A18 and A19).
  - **Registry commands:**
    - Home (⌘0) and the places (⌘1–⌘5)
    - toggle the sidebar (⌃⌘S)
    - Start/Stop (⌘⇧S), Restart, Connect
    - Search (⌘K), Help (⌘?), Shortcuts (⌘/)
  - **Native Backend menu:** as in A18.
  - **Tray menu:** as in A19, listing each backend's state, Copy address, Stop all, Open and Quit.
  - Remove the tab, drawer and right-bar commands.
  - **Done when:**
    - A test asserts that the native menu and the palette list the same command ids.
    - Disabled items carry their reason.
  - **Commit:** `feat(mockrain): update the commands and menus for the Signal shell`.

- [x] **T17.C12** Night Yard tokens (amendment 64): replace the Harbor values with `designs/5-night-yard-tokens.json` and `designs/5-night-yard-tokens.css`, adopt the light theme the design ships, keep the parity and contrast tests, and delete the Harbor-only tokens. Done when both themes pass the AA contrast pairs and `tokens.ts` and `tokens.css` agree.
- [x] **T17.C13** Cross-platform window (amendment 64): one window contract with three chrome variants, opaque on all three, no `macOSPrivateApi`, and no macOS-only window effect in the shared layout. Done when every top-level screen renders at all three chromes and the window drags by the toolbar on each.
- [x] **T17.C14** Night Yard shell (amendment 64): the sidebar, toolbar and places rebuilt to the Night Yard screens, with the Coverage-table IDs as the acceptance reference. Persisted state keeps its version and migrates if the route shape changes. Done as: the title bar with breadcrumb and search (A1), the six-place rail (Home, Requests, Mocks, Content, Agents, Share; the owner chose to show all six, so Share is on the rail and Requests, Agents and Share say plainly that their phases are not built yet), the Backends list grouped by state with ports and right-click actions (A2), and Home as the Workspace with one card per backend that opens Traffic and Settings. Saved state stays at version 2; the loader renames Endpoints to Mocks, Data to Content and Signal's Requests place to Mocks. The Runtime and Wire panels wait for the phases that fill them.
- [x] **T17.C15** Remove what only Signal used (amendment 64): the macOS material rules, any component variant Night Yard does not use, and the remaining Studio references. Done when `grep -r "signal/" app/src` and `grep -r "studio/" app/src` are both empty. Done as: the shell moved from `app/src/signal` to `app/src/yard` and its stylesheet to `yard.css`, imported once; five style rules nothing used are gone; the Studio wording left in the component, command and guide docs is gone. The macOS material rules were already removed by C13 (only the traffic-light inset remains, in the macOS chrome), and Night Yard uses both tab variants (underline and segmented), so both stay. Storage keys keep their names so saved state loads.
- [x] **T17.C16** Commands and menus per platform (amendment 64): the command registry gains a per-platform shortcut map (⌘ on macOS, Ctrl elsewhere), and the native menu, tray and menu-bar equivalents are specified for Windows and Linux. Done when a test asserts the menu and the palette list the same command ids on each platform map. Done as: `SHORTCUTS` holds one map per platform, and every key is the same with ⌘ swapped for Ctrl except the sidebar, which is ⌃⌘S on macOS and Ctrl+B on Windows and Linux. Keys match per platform (⌘ alone on macOS, Ctrl alone elsewhere), and labels read ⌘K or Ctrl+K. Windows and Linux have no app menu: Exit (Windows) or Quit (Linux) ends File and About ends Help; Undo and Redo, which their menus cannot hold, stay with the text field; Linux, which has no Quit, Minimize or Maximize role, gets Quit as an ordinary item. Show in Finder reads Show in File Explorer or Show in file manager. The tray is one menu on all three, with Exit on Windows. `registry.test.ts` asserts menu and palette parity for macOS, Windows and Linux; `menu.rs` tests the Windows and Linux mappings.

**Reviewer checklist (phase C):**
- The screens match the design at 1280 and 800 px, in light and dark.
- No feature placeholders ("soon", "coming in a later release").
- No hover-only actions.
- Focus is visible everywhere.
- Frozen names are untouched.
- The web dashboard works.
- Each task's docs are in the same commit.

### Phase D: move the existing features into Signal (`ws17/d-pages`)
**Rule:** a feature that is not built yet is not shown. Later phases add their own screens:
- the expectations in Checks (H3)
- Requests (E)
- the agent activity (G)
- snapshots (H1)
- Forward and record (H2)
- the "Then" stateful option (H6)

- [x] **T17.D0** Engine contract: request-matched scenarios and the request definition. These are the first commits of the phase. Existing `backend.json` files parse and behave exactly as before. Done in commits `fc14706` (scenario `when` conditions, the order of precedence and `matchedBy` in the request log) and `e94e8bf` (request `headers` and `example` in `RequestSchemas`, with request headers as OpenAPI parameters).
  - **Contract (`engine/src/schema.ts`):**
    ```ts
    const ScenarioCondition = z.strictObject({
      part: z.enum(['query', 'header', 'body', 'param']),
      name: z.string().min(1).max(200), // header names are case-insensitive; body uses a JSON path like $.user.id (parseJsonPath)
      test: z.enum(['equals', 'contains', 'present', 'missing', 'matches']),
      value: z.string().max(2000).optional(), // required for equals, contains and matches
    });
    // ScenarioSchema gains (optional):
    when: z.array(ScenarioCondition).max(20).optional(), // all must match
    // RequestSchemas gains (optional):
    headers: z.array(z.strictObject({ name: z.string().min(1).max(200), required: z.boolean().default(false), example: z.string().max(2000).optional() })).max(50).optional(),
    example: z.unknown().optional(), // example body used by Try it
    ```
  - **Choosing the scenario (the engine and the test kit):**
    1. the `x-mockrain-scenario` header
    2. the scenario forced with `PUT /scenarios/:endpointId` ("Always one scenario")
    3. the first scenario, in definition order, whose `when` conditions all match
    4. the normal response

    A scenario without `when` never matches by itself, and the built-in scenarios never match by themselves.
  - **Request log:** each entry gains `matchedBy: 'header' | 'forced' | 'when' | 'normal'`. It already has `scenario`.
  - **Order:** scenario order is the key order in `backend.json`. Reordering goes through the existing endpoint update route.
  - **Regenerate:** `schemas/backend.schema.json` and the OpenAPI export, where request headers become parameters.
  - **Tests:**
    - each test type
    - header case
    - a body JSON path
    - an invalid path refused with a clear message
    - the order of precedence
    - an unchanged fixture from before this change
    - the test kit giving the same result as the server
  - **Docs:** the engine README section "Scenarios", and a guide page.
  - **Commits:**
    - `feat(mockrain): match scenarios to the request with conditions`
    - `feat(mockrain): describe request headers and an example body`
- [x] **T17.D1** Endpoints in Signal.
  - **List:**
    - Each row shows its hit count and the last status, using the engine's endpoint stats.
    - Selection works with ↑↓ and ↵. The context menu has Send, Duplicate, Copy URL, Copy as cURL and Delete with Undo (E12).
    - The "openapi.yaml linked" line appears when the backend has one.
    - The empty state is E11.
  - **Detail tabs** (the `Tabs` segmented variant):
    - **Request (E13):**
      - path params from `:name` in the path
      - query, headers (with Required) and the body
      - for a `crud` endpoint, the body fields come from the collection, with a link to Data fields
      - the example body
      - "Needs sign-in" is `auth: "bearer"`, which adds a required `Authorization` header
    - **Responses (E2, E3, E15, E16):**
      - **Your app gets:** "The matching scenario" or "Always one scenario", using the admin scenario API.
      - **Chips:** name, status and delay, with Default or Live on the one in use. "Add scenario" offers the built-ins as presets. Reorder with ⌥↑ and ⌥↓, or by dragging.
      - **Selected scenario:** "When the request…" (the `when` conditions table), then "Respond with" (status and delay), headers (`KeyValueTable`), and the body, which comes from the table, is written, or runs code.
      - **Normal, for `crud`:** shows the table settings (list shape, owner field, search fields) and a preview with the current data.
      - **Code:** uses the existing JS handler endpoint type.
    - **Try it (E1, E14):**
      - **Request:** the method, base and path line, then query params, headers and the body, all editable and prefilled from Request.
      - **Act as:** an app user, through the admin issue-token route.
      - **Sending:** the engine sends the request (not the webview), with ⌘↵.
      - **Response:** status, time, size, and the scenario with its `matchedBy`. Headers start folded with Show/Hide; the body is pretty-printed.
      - **Actions:** Copy as cURL, Copy body, Save as a scenario.
      - Recent requests from your app appear below.
    - **Checks (E4):** OpenAPI request validation, with strict 400, where the backend has a linked spec. Expectations arrive in H3.
  - **Endpoint kinds and flows:**
    - GraphQL (E5) from `GraphqlRunner`, WebSocket and SSE (E6) from `LivePanel`, Capture (E7) from the inbox.
    - Add endpoint (E8) inline, from `EndpointDialog`'s kinds.
    - Import (E9) from `ImportDialog`, with its preview.
    - Export and Check against OpenAPI (E10) from `SettingsTools`.
  - **Done when:**
    - E1–E16 (except the parts of later phases) match the design at 1280 and 800 px, in light and dark.
    - Response and request headers and bodies round-trip to `backend.json`.
    - Every guide kit item exists.
    - Checked as: the design check workflow (`local-backend-design-check.yml`, `scripts/design-shots.mjs`) takes every phase D screen of Mocks, Content, Traffic and Settings at 1280 and 800 px, in dark and light. Its run on main after PRs 214–216 took all 124 shots; the fixes it led to are hidden Settings sections, Traffic's section tabs below 960 px and the entry editor covering the list below 960 px.
  - **Commits:** one each for the list, Request, Responses, Try it, Checks, and the kinds.
- [x] **T17.D2** Data (D1–D8, D10, D11).
  - The tables grid, with inline edit and multi-select.
  - The record editor beside the table, with every field type.
  - The fields sheet, including who can read and write.
  - Import and export.
  - Users, with Issue token and the "Signed in now" list.
  - Media, with "Used by".
  - Content, with locales, right to left, and draft and publish.
  - Content types.
  - The stopped state.
  - Snapshots (D9) wait for H1.
- [x] **T17.D3** Traffic (T1, T3, T5, T6, T7).
  - The live list, with filters by source and status.
  - The detail, with Replay and Save response as scenario. "Open in Requests" waits for phase E.
  - The last-hour summary line, which replaces Overview's numbers.
  - Captured webhooks.
  - The readable server log: time, level and message, with the raw log one click away.
  - Send to app: push, webhook and realtime.
  - T2 waits for H4. T4 waits for G.
- [x] **T17.D4** Settings (S1–S6, S8–S10, X4).
  - One page with a section list and a single save bar that appears only when something changed.
  - **HTTPS:** "HTTPS is off" with Create certificate, which replaces the CLI hint.
  - CORS, responses, simulate (network presets, failures, session mode), sign-in and the OAuth mock, push, webhooks, automated tests (with the `x-mockrain-*` names), and team (members, roles, two-step reset, API keys, audit log, CI sessions).
  - Backup and remove.
  - The view-only state.
  - S7 waits for H2.
  - The X5 simulation notice shows on every place while simulation is on.
- [x] **T17.D5** Coverage and clean-up.
  - **Coverage test:** it maps every old tab and setting to its Signal screen ID (from the design's Coverage table) and fails when an old feature has no mounted home.
    - Done as: `app/src/yard/coverage.ts` maps the ten tabs `shell/BackendView` mounted and the old Settings sections to Night Yard IDs and the component that hosts each now; `coverage.test.tsx` (AC-D5-1 to AC-D5-5) opens the window and finds each home. The old Inbox's captured request, Replay and Clear live in Mocks' Captured view (E7). D8, T5, T6, G3, the expectations and Share are listed as deferred with their phase.
  - **Delete:** the old `tabs/` wrappers and `shell/BackendView` once nothing uses them.
    - Done as: `shell/BackendView`, the old `shell/Sidebar` and 26 of the 30 files in `app/src/tabs/` are deleted with their tests; `BackendOnly` moved to `app/src/yard/BackendOnly.tsx`. Four tab files stay because live screens use them: `ContentTypeDialog` (Content), `Media` for its `Thumb` (Content's Media and the media picker), `ExportMenu` (Mocks) and `ImportDialog` (New backend). The dialog and menu tests moved beside them. `coverage.ts` keeps each old file as the record, and AC-D5-1 and AC-D5-2 check the map and the tab files left.
  - **Re-run** the unslop review on the built app and attach the report. The target is at least 20/24.
    - Done as (2026-12-27, T17.W9): [`reviews/2026-12-27-familiar-unslop-review.md`](reviews/2026-12-27-familiar-unslop-review.md), 20/24.
      The first had 15. The agent that made the last fixes gave the score.

**Reviewer checklist (phase D):**
- Backends made before D0 still behave the same.
- The UI says "response", never "answer".
- No placeholders for later phases.
- Every destructive action has Undo or a confirm.
- Request and response headers and bodies are visible and editable where the design shows them.

### Phase E: request runner (`ws17/e-runner`)
- [x] **T17.E1** Request model and storage:
  - collections and folders as plain files in the project (`requests/*.json`, git-diffable)
  - history (local, capped), environments with `{{variables}}`, and secrets in the OS keychain (shown masked)
  - an auto-created "Local" environment per project: `baseUrl`, plus a token after login
  - Done as (engine): one file per request under `requests/<collection>/<folders>/<name>.json` and environments under `environments/<name>.json`, with admin routes to list, read, save, move and delete them (`src/runner/files.ts`); secret values in `.data/secrets.json`, never in the project; a built-in `Local` environment whose `baseUrl` is the backend's address; a local history of the last 200 sends; `POST /runner/send` takes `environment`. Done as (app): Requests is a place on the rail for the open backend, with the collections sidebar (filter, open, unsaved marks), the environments to pick from and the latest sends, which reopen in a new tab (`app/src/requests/`). Done as (app, environments): Manage environments opens an editor with each environment's variables in a table, secrets masked and kept unless a new value is typed, `.env` lines pasted in or copied out (secrets as their `{{name}}`), new, duplicate, delete and set active, and the variables the open requests use but the environment lacks. Done as (app, History, R11): Show all beside History (or Command or Control and Y) opens every send kept, newest first with the count against the cap, filters for the text of the URL and body, method, status (2xx, 3xx, 4xx and 5xx, no answer) and environment, and a card for the picked send with its time, environment, size, headers and body; Restore into editor opens it as an unsaved tab with the environment it used, Save as request turns it into a file, Copy as cURL copies it, and Clear history asks first. The engine keeps 200 sends, not the 500 the design shows, and keeps no response body, so the card shows the request's. Done as (app, Collections, R10): choosing a collection or folder in the list (the arrow beside it folds it) shows its folders and requests with each file under `requests/`, the last run of each request this session and the folder's last run; editors get New request (saved there to start with), New folder, Rename, Delete (asks first, and open tabs keep their edits unsaved), Run, and Move to on each request, and can drag a request onto a folder in the list. Renames and moves keep open tabs on their files. Done as (app, Collections, R10 actions): each row's More button or a right-click opens Open, Duplicate (editors) and Reveal file or Reveal folder (desktop app only), and the folder header has Duplicate and Reveal folder; Duplicate copies a request or a whole folder beside itself as `Name copy`, then `Name copy 2` (`POST /runner/duplicate`), and Reveal shows the file under `requests/` in the file manager. Done as (app, Collections, R10 order): editors drag a row by its handle between the others, with an amber line where it lands, or press Option (Alt) and an arrow on the handle; folders and requests each keep their own order, kept in the folder's hidden `.folder.json` (`PUT /runner/order`), and the list on the left follows it. A rename keeps its place and a copy goes after its original. Done as (app, Collections, R10 folder settings): the folder view's Folder variables table and Auth for this folder (Bearer, Basic or an API key in the headers or query), kept in the folder's `.folder.json` (`GET` and `PUT /runner/folder-settings`); a saved request's send and every request of a run use them, an environment's values winning over a folder's and an inner folder's over an outer one's, and a request with no auth of its own gets the nearest folder's, which its Authorization tab names. The chips under the URL show folder variables too. Done as (engine and app, dynamic variables): `{{$uuid}}` (and `$guid`, `$randomUUID`), `{{$timestamp}}`, `{{$isoTimestamp}}` and `{{$randomInt}}` get a new value on each send, one per name in a send so an id stays the same across the URL, headers and body; a `$` name is never read from an environment, the chip under the URL says what each gives, an unknown one stops Send with a warning, and Copy as cURL and the Code sheet keep them as written. Done as (engine and app, keychain): on a Mac the app starts the engine with `MOCKRAIN_SECRETS=keychain`, and environment secrets are kept in the login keychain, one item per environment, written through `security` with the value never on a command line and read back to check it was kept; values kept in `.data/secrets.json` before are still read and move to the keychain on the next save (`src/runner/environment-secrets.ts`). Windows, Linux and a team server keep the private file. Manage environments says where they are kept. Done as (engine and app, token after login): on a local engine, a send that reaches the backend's own login or refresh endpoint and gets an `accessToken` back keeps it as `Local`'s secret `{{token}}` (and `{{refreshToken}}`), where environment secrets are kept, so the next requests can send `Bearer {{token}}`; a logout forgets it (`src/runner/local-token.ts`). The response says the token was kept, and Manage environments shows it masked under Local with Forget the token. Done as (engine and app, local overrides): My values on this machine, under each environment's table in Manage environments, takes a value for any variable that isn't a secret, Local's `baseUrl` included; a send from this machine uses it instead of the environment's own. The values are kept in `.data/runner-overrides.json`, never in the environment file, and an empty value drops one (`PUT /runner/environments/:name/overrides`, a local engine only); deleting an environment drops its values too.
- [x] **T17.E2** Builder:
  - method and URL with variable highlighting and hover values
  - Params, Authorization (Bearer, Basic, API key, OAuth2 against the mock, "Act as app user"), Headers, Body (none, form-data, urlencoded, raw JSON/Text/XML, binary, GraphQL), and Settings (redirects, TLS, timeout, proxy)
  - Cookies (a cookie jar)
  - requests are sent by the engine or the Rust side, not the webview, so CORS does not apply
  - Done as (engine): `POST /__admin/runner/send` (editor) sends a request with `{{variables}}` filled in, follows redirects, unpacks compressed bodies and returns headers, body, size and a timing breakdown. A local engine sends to any URL; a team server only to the backend's own API, answered in process. Done as (app): open requests as tabs that are kept per backend; the method picker and URL with `{{variables}}` coloured and a chip for what each stands for in the active environment; Params and Headers tables that stay in step with the request; JSON (with the line and column of a mistake), URL-encoded (rows with an encoded preview), multipart, raw (with a content type) and GraphQL bodies, keeping the fields when switching between them; Authorization with Bearer, Basic and API key (header or query), written into the request as a header or parameter; Headers with a warning for a name sent twice, presets, Sort A to Z and the list of headers the engine adds; Settings for following redirects, the timeout and accepting any TLS certificate, saved with the request; warnings before Send; Send with Command or Control and Enter; Save as a file in a collection. Done as (engine, cookie jar): a local engine keeps the cookies servers set in `.data/runner-cookies.json` and sends them back to the addresses they match on every redirect hop, later send and collection run, as RFC 6265 reads domain, path, Secure and expiry; a request's own `Cookie` header comes first; the `cookies` setting (default on) turns it off; `GET /runner/cookies` lists the jar and `DELETE /runner/cookies` clears it or one cookie (`src/runner/cookies.ts`). Done as (app, cookies): Settings has Send and keep cookies (on by default), and the response's Cookies view lists the cookies it set and every cookie in the jar, where it goes and when it ends, with Remove and Clear jar for editors. Done as (engine and app, files): Binary is a body type that sends a file's bytes as they are, and a multipart field whose note is `file` sends a file; either is a path inside the backend folder (`fixtures/lamp.png`), never a hidden one such as `.data` or `.env`, a link or over 25 MB, and its type is read from its bytes unless the request sets one (`RunnerFiles.bodyFile`). Only a local engine sends files; a team server refuses them. cURL import reads a lone `--data-binary @file` as one, and cURL and the other languages write it out. Done as (engine and app, proxy): Settings has Proxy, an `http://host:port` address saved with the request, with `user:password@` for Basic auth and `{{variables}}` filled like the request; plain http goes to the proxy with the whole address and https through a `CONNECT` tunnel, and the app says when the address is written wrong. Only a local engine uses a proxy; a team server refuses it. Done as (engine and app, folder headers): a collection's or folder's settings have Folder headers, kept in its `.folder.json`; a saved request's send and every request of a run get each one whose name it doesn't set itself, an inner folder's over an outer one's, and the request's Headers tab lists what its folders add and which of its own headers replace them. Auth comes from the nearest folder, as before. Done as (engine and app, schema hints): when a JSON body's request goes to one of this backend's own endpoints, the engine finds it from the method and URL (variables filled in, a template part like `{id}` matching one segment) and answers its body schema from the OpenAPI document, references put in place (`POST /runner/body-schema`, `src/runner/body-schema.ts`); under the JSON editor the app names the endpoint, lists its fields with their types and which are required, says which required fields the body misses and which fields the endpoint doesn't take, and offers to start from the example or from each field; the editor checks and completes against the schema too. Done as (engine and app, environment headers and auth): an environment other than Local can give every request sent with it headers and auth, kept in its file (`PUT /runner/environments/:name/defaults`, editor); a send, a live connection and every request of a run get each header whose name neither the request nor its folders set, and the auth when neither sets one; Manage environments has Headers and auth for every request, and a viewer sees what they are. Done as (engine and app, Act as app user): Authorization, folder settings and environment headers and auth have Act as app user, which writes `Authorization: Bearer {{$appUser:mona}}`; the engine that runs the backend fills that with a new access token for the user (a user name or email) on each send, live connection and run step, as Log in as under Users issues, sends it only to its own address, and says when the user doesn't exist or is disabled; saved requests and the history keep the variable, never a token. Done as (engine and app, OAuth2 against the mock): Authorization has OAuth2, which sends `Authorization: Bearer {{token}}` and, on a local engine, signs in through one of the backend's own OAuth clients as the app user named, as its sign-in page would, keeping the access and refresh tokens as `Local`'s secret `{{token}}` and `{{refreshToken}}` and showing what the ID token says (`POST /runner/oauth2-token`, editor; `OauthService.runnerSignIn`). Left: nothing. The owner dropped a JWT signer, since Act as app user and OAuth2 already send tokens the backend issues.
- [x] **T17.E3** Response:
  - Pretty, Raw and Preview views, Headers, Cookies and Test Results
  - status, time and size with a timing breakdown
  - a JSONPath filter and search in the body
  - Save as example, and **Save as scenario**, which writes to the endpoint's mock
  - the response pane below or beside the request
  - Done as (engine): `POST /__admin/runner/save-scenario` (editor) saves a runner response as a scenario on the endpoint that answers its method and path, or on `endpointId`: the status, the JSON body kept as it is, and the headers worth keeping (`src/runner/save-scenario.ts`). Done as (app): the response pane beside the request with status, time and size, the body as Pretty, Raw, Tree (folds, and copies a value's path in the form checks read) or Preview (HTML in a sandboxed frame, images), a search with a match count, the headers, a timeline of the timing breakdown and redirects, and Save as mock, which saves the response as a scenario and offers to replace one of the same name. Done as (app, JSONPath filter): Pretty has a JSONPath box beside the search (`$.items[*].id`, `$..name`, slices, lists and filters such as `[?(@.price < 10)]` joined by `&&` and `||`); the matches show as a list with their count, a path it cannot read says why and leaves the body as it was, and it runs in the app on the body it already has (`app/src/requests/jsonPath.ts`). Done as (app, pane below): Response below, at the end of the URL bar (or Command or Control, Option (Alt) and L), puts the response under the request with the divider across, and back beside it; the choice is kept for every backend. Done as (engine and app, examples): Save as example, beside Save as mock, keeps the response's status, headers and body as a named example in the saved request's file (`examples`, at most 10, each body at most 256 KB), leaving out headers that can carry a session or a key and saying which; a name already used is replaced. `PUT` and `DELETE /__admin/runner/example?path=` (editor) save and remove one. Examples beside the status opens one in the pane, with its body, headers and the date it was saved, and an editor can delete it. Cookies came with the Cookies view and the jar, and Test Results is the Tests view. Left: nothing.
- [x] **T17.E4** cURL import (paste into the URL bar) and Copy as cURL. Code generation for cURL, fetch, axios, Python requests, Swift URLSession, Kotlin OkHttp and Dart http, in the Code sheet (R6). Done as (engine): `POST /__admin/runner/parse-curl` reads a pasted command into a runner request with warnings for what it leaves out, and `POST /__admin/runner/code` writes the request in the seven languages (both viewer, in `src/runner/`). Done as (app): pasting a cURL command into the URL bar fills the request and lists what it left out, and Copy as cURL (or Command or Control, Shift and C) copies the open request as a command, with its `{{variables}}` as written so no secret reaches the clipboard. The Code sheet (Command or Control, Shift and K, or Code beside the URL) writes the open request in any of the seven languages, remembers the language picked last, and with Fill in variables swaps each plain `{{variable}}` for its value in the active environment while a secret stays as its name. Left: nothing; the realtime languages come with the live screens (T17.E7).
- [x] **T17.E5** Scripts and tests:
  - pre-request and post-response scripts in a sandbox (no Node or file access), with a small `my.*` API for variables, request, response and assertions
  - extract a value into a variable (for example to chain the login token)
  - Done as (engine, checks without code): the owner chose checks set in a form over scripts, since the repo takes no new packages and Node has no real sandbox. A saved request holds `checks` (status, header, JSON path, body or time, with equals, contains, exists, less or more than…) and `extract` (a JSON value or header into a variable); a collection run passes a request on its checks and hands extracted values to the requests after it, and `POST /__admin/runner/checks` (viewer) runs them on a single response (`src/runner/checks.ts`). Done as (app): the request's Tests part edits the checks and variables in a form (unfinished rows are left out when sent or saved), the checks run after each send and again on demand, and the response's Tests view shows each result with what the response held and the values copied, with Put in to keep those values in the active environment (a secret stays a secret; the built-in Local can't be changed). Left: scripts, if they are wanted later.
- [x] **T17.E6** Collection runner with a pass/fail report (JSON and JUnit), and `mockrain run <collection> --env <name>` for CI.
  - Done as (engine): `POST /__admin/runner/run` (editor) runs a collection or folder's saved requests in name order and answers a JSON report; a request passes on a status below 400 (`src/runner/collection.ts`). The CLI's `run <dir> <collection> [--env <name>] [--var name=value] [--junit <file>] [--json]` does the same from the command line and exits 1 when one fails. Checks and extracted values came with T17.E5. A run takes `only` (the paths to run again), and `POST /__admin/runner/junit` (viewer) writes a report as JUnit. Done as (app): Run beside a folder in the list (editors) shows the Run report (R13): passed, failed and checks, a row per request with its status, checks, time and timing bar, each failure with its reason, Re-run failed (its new results take the old ones' place), Export JSON or JUnit, Copy CLI command, and a row opens its request. Left: the response bodies in the report, which the run doesn't keep.
- [x] **T17.E7** Realtime clients: GraphQL (schema fetch, variables), WebSocket and SSE.
  - Done as (engine, GraphQL): a `graphql` body (query, variables as JSON text with `{{variables}}`, operation name) is sent as GraphQL over HTTP asks, a GET in the query string and any other method as a JSON body, and written the same in the Code sheet; `POST /__admin/runner/graphql-schema` (editor) fetches a server's schema with the introspection query and answers its SDL and the fields of its root types (`src/runner/graphql.ts`). Done as (app): the GraphQL body with its query, variables (checked as a JSON object) and operation name, and Load schema, which lists the operations and shows the SDL. Done as (app, completion): once the schema is loaded, Ctrl+Space in the query offers the fields of the type at the cursor with their arguments and type, following aliases, arguments, directives, fragments, inline fragments and union members, and the operation keywords at the top level (`app/src/requests/graphqlComplete.ts`).
  - Done as (engine, WebSocket and SSE): `POST /__admin/runner/live` (editor) opens a WebSocket or an event stream from a runner request on a local engine and keeps the last 1,000 messages; `GET /__admin/runner/live/:id?after=<seq>` (viewer) reads the new ones, `POST …/send` sends text on a WebSocket and `DELETE` closes it (`src/runner/live.ts`). Done as (app, live): WS and SSE sit under Live in the method list and are saved like any request; Send becomes Connect and Disconnect, and the response side lists the messages newest last (time, direction, SSE event name, first line; a row opens to the whole message with Copy), with a direction and text filter, Clear, the handshake headers and, for a WebSocket, a message box that sends text or checked JSON (Command or Control and Enter). A WebSocket offers the subprotocols of its `Sec-WebSocket-Protocol` header and sends no body; an event stream opens as a GET, or a POST with a body. Closing the tab closes its connection (`app/src/requests/LivePane.tsx`, `useLive.ts`). The Code sheet writes a live request in the four languages with a realtime client, as R12 says: JavaScript (`WebSocket`, or `fetch` reading the stream), Swift (`URLSessionWebSocketTask`, or `bytes(for:)`), Kotlin (OkHttp `newWebSocket`, or the response's lines) and Dart (`dart:io` `WebSocket.connect`, or `http` streaming); `POST /__admin/runner/code` answers 400 for another language, and Copy as cURL is hidden for a live request (`src/runner/codegen-live.ts`). Done as (runs): a collection run does not send a live request, since it stays open; its result is `skipped` with the reason, counted apart from passed and failed, written as a JUnit `<skipped>` and as `skip` on the terminal, shown as skipped in the Run report and left out of Re-run failed, and the CLI exits 0 only when something passed and nothing failed (`src/runner/collection.ts`, `app/src/requests/RunReport.tsx`).

### Phase F: devices and connecting an app (`ws17/f-devices`)
- [x] **T17.F1** Device discovery:
  - iOS simulators (the existing `simctl`)
  - Android emulators and USB devices (`adb devices -l`, emulator name, API level)
  - physical devices seen on the LAN through recent traffic
  - browsers through the Mac trust store
  - each one with the correct base URL (`localhost`, `10.0.2.2`, or the LAN IP)
  - Done as (app): `list_devices` in `src-tauri/src/devices.rs` lists the booted simulators (`simctl`), every device `adb devices -l` sees (the AVD name and API level, an unauthorized or offline device marked as not ready) and, on macOS, the Mac's browsers, each with its host (`localhost`, `10.0.2.2`, or `null` for the network address). A missing `xcrun` or `adb` is reported, not shown as an empty list. The Connect sheet's Devices tab shows each one with its base URL. Done as (engine and app, LAN): a local engine notes each device that calls its own port from a local network address, with a label from its User-Agent (iPhone, Pixel 8, Android device), its request count and last call, leaving out loopback, this computer's own addresses, public addresses and share-link traffic; `GET /__admin/devices/network` (viewer) lists those heard from in the last hour, at most 50, kept in memory only, and a team server lists none (`src/network-clients.ts`). The Devices tab adds them under On your network, with this computer's network address as the base URL and the trust state Unknown, the CA QR being the way to install. Left: nothing.
- [x] **T17.F2** CA trust per device:
  - **Detect** the state: Trusted, Installed but not trusted, Not installed, or Unknown.
  - **Install CA:**
    - iOS simulator: `simctl keychain add-root-cert`.
    - Android emulator: push the CA and open the security settings. Note that only debug builds trust user CAs.
    - Physical device: QR download plus written steps.
  - **Honest next steps:** each flow states its remaining manual step.
  - **Status everywhere:** the overall state shows on Home and in the Connect sheet's Devices tab (A7, C2).
  - Done as (app): the CA is mkcert's (`mkcert -CAROOT`), named by its SHA-256 and old subject hash (`openssl`). A simulator's state comes from its `TrustStore.sqlite3` (read only, with `sqlite3`), the Mac's from `security find-certificate` and `verify-cert`, and an Android device's from `/data/misc/user/0/cacerts-added` when the device lets adb read it, otherwise Unknown. Install reuses the engine's `trust ios`, `trust android` and `trust mac` (the Mac asks first), and `open_android_security_settings` opens the security screen. A phone gets the CA QR and written steps and stays Unknown. Home and the Devices tab show each state and a summary line.
- [x] **T17.F3** "Connect your app":
  - a framework picker (Web Vite/Next.js/fetch, React Native/Expo, Flutter, Swift, Kotlin, Node, curl) and a client-target picker, with a copyable snippet for the project's port
  - CORS settings in the engine (allowed origins, credentials, preflight) and the browser trust status
  - Done as (app): Connect's "Your app" tab has a Snippet section (`lib/snippets.ts`) with Framework and "Runs on" pickers; the snippet uses the address for that target (`localhost`, `10.0.2.2` or the LAN address), the first plain GET endpoint as its example, and, over HTTPS, the CA steps curl, Node and Android need. The engine's CORS settings already existed (`cors` in `/__admin/settings/faults`, edited in Settings); for a web framework the section shows whether they allow the dev server's origin, with "Allow <origin>" to add it, and whether this Mac's browsers trust the CA.
- [x] **T17.F4** Device QR on the toolbar, in the Backend menu and on Home. New project templates: Blank, From OpenAPI, Mobile app preset (the template app's preset), and CRUD starter.
  - Done as (engine, app): New backend offers Blank (`empty`), From OpenAPI (`empty`, started, then the import dialog), Mobile app (`mobile-app`) and CRUD starter (new `crud-starter`: a `tasks` collection with full CRUD at `/tasks`). The device QR (app) opens from Device QR in the toolbar, "Show device QR…" in the Backend menu (`backend:device-qr`) and the backend's context menu, and QR on a running Home card; it shows the phone address as a QR, and over HTTPS a second QR that downloads the CA.

### Phase G: MCP server (`ws17/g-mcp`)
- [x] **T17.G1** The engine hosts one MCP tool set over two transports:
  - **stdio:** `mockrain mcp`, which attaches to the running app with a per-install token, or runs headless on the project files.
  - **Streamable HTTP:** at `127.0.0.1:<port>/mcp`, with Origin and Host checks, bound to localhost; in team mode it sits behind team API keys.
  - **Before building:** check the transports and auth against the current MCP specification and the pinned SDK version (context7). Never from memory.
  - Done as (local): `@modelcontextprotocol/sdk` 1.32.2 checked against the 2026-07-28 MCP specification ([ADR-022](../../docs/content/docs/adr/022-mcp-server.mdx)). `serve` opens a stateless Streamable HTTP listener on `127.0.0.1` (kept port, loopback socket, Host and Origin checks, per-install bearer token in `~/.mockrain/mcp/token`); `mcp` attaches over stdio to a running backend or serves a folder headless. Tools call the admin API; `status` and `list_endpoints` so far.
  - Done as (team): the team server serves `POST /b/<id>/__mcp` behind that backend's API keys. An `admin` key gets the standard profile, a `read-definition` key read-only (still limited to the key's routes), other scopes `403`; a foreign `Origin` is refused. The tools call the team server's own admin route with the same key over loopback, so the audit log records each change under the key; the Agent activity feed is left out there. Left: the hosted web mode.
- [x] **T17.G2** Tools, from `research.md` §2.2:
  - status and projects; endpoints, scenarios and handlers; OpenAPI import, sync and export
  - records and seed data; users and tokens; content; logs and `assert_request_received`
  - `send_request`, `run_collection` and `generate_code`
  - network and faults; push, webhooks, SSE and WebSocket emits; snapshots; docs
  - every tool annotated as read-only or destructive
  - Done as (definition tools): `get_endpoint`, `create_endpoint` and `update_endpoint` (shape checked against the endpoint schema, `dry_run`, changed fields in the answer), `delete_endpoint` (`confirm`), `reset_scenarios`, `set_handler` (scope `handlers`; plain names in `handlers/`, written to a temporary file and renamed), `export_openapi`, `preview_openapi_import` and `import_openapi` (text, or a URL the MCP server downloads after the SSRF guard), `list_snapshots`, `create_snapshot`, `restore_snapshot` (`confirm`, the automatic snapshot as undo) and `get_docs` (JSON Schema per top-level field and endpoint type). `sync_openapi` (downloads an import that came from an address again; `dry_run` by default, then `expect_hash` and per-endpoint `choices`) and `list_projects` (the backends that serve MCP on this computer) and `switch_project` (over the stdio relay the session moves to the other running backend and the client is told the tool list changed; a direct HTTP connection gets the other backend's address).
  - Done as (data tools): `list_collections`, `query_records` and `get_record` (records as untrusted data, 100 a page), `update_record`, `delete_record` (`confirm`), `reset_data` (`confirm`, the seed reset's own snapshot as undo), `list_users`, `create_app_user` and `issue_token` (a token for this mock backend only), `list_content_types`, `get_entries`, `upsert_entry` and `publish_entry`, `get_log_entry`, and `assert_request_received` over `POST /requests/check`. There is no admin route to clear the log, so `clear_logs` is not built.
  - Done as (runner tools): `send_request` (the address checked by the SSRF guard after its placeholders are filled, no redirects followed, the response as untrusted data), `run_collection` (without `external-http`, only when every saved request goes to the backend's own address) and `generate_code`; `set_network`, `set_faults` and `clear_faults` (backend-wide or one endpoint); `send_push` (scope `external-http`, since it reaches a real device); `list_webhooks`, `trigger_webhook` and `get_inbox`; `list_live_clients` and `emit_event` (one tool for SSE and WebSocket).
- [x] **T17.G3** Permissions:
  - profiles: read only, standard and full
  - scopes: read, write, destructive, handlers and external HTTP; `--disable-tools`
  - an automatic snapshot before each write batch
  - an SSRF guard on outbound URLs
  - logs and records returned as labelled untrusted data, with auth headers redacted
  - Done as: profiles read only, standard (default) and full pick the scopes; the profile and disabled tools are kept in `~/.mockrain/mcp/settings.json`, read per request, and `serve --mcp-profile`/`--mcp-disable-tools` and `mcp --profile`/`--disable-tools` set them for a run (attached, `mcp` can only narrow). Tools outside the profile are not listed. Before the first change of a batch (changes under a minute apart) the server saves an automatic snapshot and names it in the answer; no snapshot, no change. `get_logs` returns labelled untrusted data with sign-in headers redacted and bodies cut. `checkAgentUrl` allows the backend's own address and needs `external-http` for public hosts, never private ones. New tools for this: `get_logs`, `set_active_scenario`, `create_record`. Records, app users and content entries now get the same wrapper (G2 data tools).
- [x] **T17.G4** AI & MCP page and Agent activity:
  - on/off, transports, the token, and the profile
  - copy snippets for Claude Code, Codex and Cursor, plus "Copy AGENTS.md snippet"
  - a feed of tool calls with Undo, which restores the batch's snapshot
  - Engine done as: `GET /__admin/mcp` (the address, the folder and each tool with whether the settings allow it), `PUT /__admin/mcp/settings` (`enabled`, which opens or closes the endpoint at once, `profile` and `disabledTools`) and `GET /__admin/mcp/token`, all for the owner; every tool call goes into an in-memory feed of the newest 200 (`GET /__admin/mcp/activity`) with its batch's snapshot as the undo.
  - App done as: the rail's Agents place. It turns agent access on or off and picks the profile for every running backend, shows the address and the token (hidden until asked), and copies a setup for Claude Code (`claude mcp add --transport http`), Codex (`config.toml` with `http_headers`) and Cursor (`.cursor/mcp.json`), plus an AGENTS.md note without the token. The activity feed refreshes every 2 seconds and offers Undo once per batch, after a confirmation that names how many changes go back.
- [x] **T17.G5** MCP contract tests: tool schemas, permission denials and snapshot and undo, plus a smoke test with a real MCP client.
  - Done as: `test/mcp-contract.test.ts`. Every tool's name, scope, annotations and input schema are kept in `test/fixtures/mcp-tools.contract.json`, so a change to what agents see shows in the diff. Each tool is checked for the same shape (snake_case name, title, description, annotations that match its scope, `confirm: true` on destructive tools). Each profile lists exactly its tools, and a read-only client's write, destructive, handler and external calls are refused with nothing changed. One snapshot covers a batch across records, endpoints and faults, and restoring it undoes all three. The `mcp` command runs as its own process for a real stdio client.

### Phase H: power features (`ws17/h-power`)
- [x] **T17.H1** Snapshots: named snapshots, restore, and "Reset to seed", built on the existing `snapshot.ts` archive format. Done as (engine): snapshots are kept in `.data/snapshots/` as backend archives with a name beside each, behind `GET`/`POST /__admin/snapshots`, `POST /__admin/snapshots/:id/restore`, `DELETE /__admin/snapshots/:id` (admin) and `POST /__admin/reset-to-seed`. A restore brings back the definition, `handlers/`, `seed/`, all data and uploaded files, and signs everyone out; "Reset to seed" gives each collection its seed rows and the app users `auth.seedUsers`, and leaves the definition, files and content entries. Both save an automatic snapshot first (the newest 20 are kept), which is the undo for the D9 screen and the agent Undo in G4. The Snapshots screen (D9) is added with phase D2, per the phase D rule.
- [x] **T17.H2** Proxy mode: unmatched routes are forwarded to a real API URL. **Record** turns proxied traffic into endpoints and scenarios, with secret headers stripped. Proxy done as (engine): `proxy: { target, enabled, timeoutMs, acceptAnyCertificate }` in `backend.json` sends a request that no endpoint answers (no path, or no method on that path) to the target with its whole path and query; the response comes back unpacked, with this backend's CORS and a `Location` on the target made local; the engine's outbound rules apply (a team server calls public `https:` only); `x-mockrain-proxied` stops a loop with a 508; the request log marks it `proxied`; `GET`/`PUT /__admin/settings/proxy` (admin). Record done as (engine): `proxy.record` keeps the newest proxied response per method, path and status in memory (200 at most), without credential or transport headers and with secret body values redacted; `POST /__admin/proxy/recordings/apply` turns them into static endpoints (lowest 2xx as the answer, other statuses as scenarios) or scenarios on a static endpoint that answers the path, skipping what cannot be used with the reason; `GET`/`DELETE /__admin/proxy/recordings`. The Settings screen (S7) comes with phase D.
- [x] **T17.H3** Request checks: "Expect requests" (method, path, body match, count, time window), available from the UI, the test kit, `mockrain` CLI and MCP. Done as (engine): one checker in `shared/expectations.ts` answers `POST /__admin/requests/check` (viewer), the test kit's `expectRequest`, `checkRequests` and `waitForRequest`, and `mockrain expect <dir> --file <file>`, which reads the request files of a served backend. A failed check lists up to three near misses with the reason. Done as (app): Settings, Automated tests has Expected requests, a table of method, path, query, body and times, checked against the last 500 requests with the near misses shown (`app/src/settings/TestsSection.tsx`). Done as (MCP): `assert_request_received` runs the same check, with `since` and `until` for a time window. Left: nothing.
- [x] **T17.H4** OpenAPI request validation: incoming requests that break the spec are flagged in Traffic, with an optional strict 400. Generate TypeScript types from collections, content types and OpenAPI. Validation done as (engine and app): `invalidRequests` (`log`, the default, or `reject`; per endpoint `inherit`/`log`/`reject`) decides what a request that breaks the `request` schemas gets; `log` answers as usual and records `requestIssues` in the request log, which Traffic marks "breaks spec" and lists in the detail. Types done as (engine and app): `types <dir> [--out]`, `GET /__admin/types` (viewer) and Settings → Save TypeScript types… make one file from the generated OpenAPI document: collections, content types, and each operation's params, query, request body and 2xx response (imported schemas included); tested to compile under `tsc --strict`.
- [x] **T17.H5** Import from Postman collection, Mockoon environment, Insomnia/Bruno, HAR and cURL. Export to OpenAPI, Postman and a backend archive. Each importer has fixture tests. Import done as: a reader per format in `engine/src/import/` (Postman v2.0 and v2.1, Mockoon, Insomnia v4 JSON and v5 YAML, Bruno's JSON collection export, HAR, cURL commands) feeding one builder (`collect.ts`) that makes static endpoints with saved responses as scenarios; `detect.ts` picks the reader, so Import API file and `import <dir> --from <file>` take any of them and the preview, diff and re-import work unchanged. Bruno `.bru` files are refused (no parser of our own), HAR headers and cookies are never kept, and each format has fixture tests. Export done as: `export <dir> --to openapi|postman` and `GET /__admin/export/postman` (viewer) build a Postman v2.1 collection from the OpenAPI document, with `{{baseUrl}}`, bearer sign-in and the scenarios as saved examples; the archive is the existing snapshot. The Endpoints screen has an Export menu for all three (the archive for admins).
- [x] **T17.H6** Stateful scenarios: a scenario can switch to the next one after N calls or on a request match (for example login fails twice, then succeeds). Done as (engine): a scenario takes `then: { scenario?, after | when }`. `after` hands over once the scenario has answered that many requests in a row, counted when the scenario is chosen so requests sent together still hand over on time; `when` hands over after the first matching request, which still gets the old scenario. Without `scenario` the next requests get the normal response. The hand-over comes right after the `x-mockrain-scenario` header and before a forced scenario and `when` matches, chains to further hand-overs, and starts again when the endpoint's scenario is forced or cleared, a test kit session is reset, or the definition changes. Header requests don't count. The request log records `matchedBy: "then"`. The "Then" option on the scenario editor (screen E3) is added with that screen, per the phase D rule.

### Phase I: share links (`ws17/i-share`)
Share a running backend with people outside the local network, like VS Code's port forwarding.
- [x] **T17.I1** Research and ADR `019-share-links`:
  - **Providers to compare from their current docs:**
    - a relay through the owner's own Mockrain team server (no third party; it already has accounts and HTTPS)
    - Cloudflare Tunnel's no-account quick tunnels through `cloudflared`
    - ngrok with the user's own token
  - **For each provider, compare:** terms, limits, latency, cost, and how the binary is shipped or installed.
  - **Decide:** the default, and a pluggable `ShareProvider` interface (start, stop, status, public URL).
  - **Decided (2026-12-11, amendment 64):** Cloudflare quick tunnels are the default, because they need no account, cost nothing and serve HTTPS. The owner's own relay stays the team-mode option. The interface is still required, so the default can change.
  - **Done as:** ADR-019 compares the three from their docs and defines `ShareProvider` (`status`, `start` to a local address, and a tunnel with its public URL, `stop` and `closed`). The engine uses a `cloudflared` already on the `PATH` and never downloads or bundles it.
- [x] **T17.I2** The engine's share mode:
  - Only the public API is exposed. The admin API (`/__admin`) and the MCP endpoint never are.
  - **Visibility:**
    - Private, the default: the link needs a share key, sent as a header or a `?key=` the first time, after which it is kept in a cookie.
    - Team: the link needs a team sign-in.
    - Public: an explicit choice, with a warning.
  - **Limits:**
    - an expiry (1 h, 8 h, 24 h, or until stopped)
    - an optional read-only mode (GET and HEAD only)
    - its own rate limit
  - **Requests through the link:** they are labelled "shared" in Traffic, and CORS allows the shared origin.
  - **Done as (engine):** `engine/src/share/` with `GET`, `POST` and `DELETE /__admin/share` (owner only). The tunnel points at a separate listener on `127.0.0.1`, whose gate checks, in order, that the link is on and not expired, that the path is the public API (`/__health` and `/__docs` are the only `/__` paths), the key (header `x-mockrain-share-key`, or `?key=` once, then an HTTP-only cookie), read-only mode and the per-minute limit. The key never reaches endpoints or the log. Requests carry `source: "shared"` in the request log. A share carries no WebSocket upgrades.
  - **Done as (team relay):** team links go through the owner's own team server. Every account makes its own team tokens (`mkt_...`, hashed, `/__hub/me/tokens`). The engine connects out to `/__relay` with the sharer's token and gets `/r/<id>/`; visitors send their own token in `x-mockrain-team-token` (or, with no separate public host, their dashboard sign-in). Any enabled team account may open a team link (owner's choice, 2026-12-12). The engine adds a per-tunnel proof to each relayed request, and the gate refuses requests without it. Limits: 8 MB bodies, 30 s per request, three relays per account, no WebSocket upgrades.
- [x] **T17.I3** Share UI:
  - Share a link in the Connect sheet (C3), the backend's context menu (A10) and the Backend menu (A18)
  - a dialog with visibility, expiry and read-only options, the URL, a QR and Copy
  - active shares show on the backend's Home row and in Connect, with Revoke (A7, C3)
  - shares stop automatically when the backend stops or the app quits
  - **Done as:** `app/src/share/`. Share a link is in the sidebar's and Home's backend menus, the Backend menu and Search (`backend:share`), and as the Connect sheet's third tab. `SharePanel` sends `POST /__admin/share` with who can open it (anyone with the link, team members with the team server and the person's own team token, or anyone, with a warning), the expiry and read-only, then shows the link with its QR, Copy, what it allows, the requests so far and Stop sharing (`DELETE`). An open link shows on the backend's Home card and in Connect's Your app tab, with Copy and Stop sharing. The Share place on the rail (I1) lists every backend with its link. A missing `cloudflared` is named and still allows a team link, and the last link's end reason is shown. The link stops with the backend: the engine ends it on stop (`backend-stopped`), and the app stops every engine when it quits. Left: nothing.
- [x] **T17.I4** Tests: the admin API is never reachable through a share, a missing or wrong key is rejected, expiry and revoke take effect immediately, and read-only mode blocks writes. Docs page "Share a backend".

### Phase J: guide and discoverability (`ws17/j-guide`)
The goal is that a developer who opens Mockrain for the first time can connect their app and see its first request in **under 5 minutes, without reading docs**, and that they find each major feature without being told. Guidance stays quiet: it is skippable, it never blocks, it stays out of the way after it is dismissed, and it is always reachable again from Help.

**Single source for the content:** the guide lives as Markdown in `apps/local-backend/guide/` (it moves with the repo). It has one page per feature and per task, with front matter: `title`, `summary`, `screen` (the app screens it explains), `keywords`, `level` (basics, testing, observe, advanced). The same files are bundled into the app (so they work offline), published on the docs site, and served to agents through the MCP `docs` tool and an `llms.txt`.

- [x] **T17.J1** Guide kit (the contract the other phases rely on; build it early, in phase C, then complete it here):
  - **Components:** a `guide/` loader and index, `<HelpLink page>`, `<Tip id screen>` (shown once, then remembered locally), `<HelpIcon>` for settings, and the right-bar **Guide** panel, which shows the page for the current screen with search.
  - **Search:** ⌘K finds guide pages and "How do I…" questions, ranked together with actions.
  - **Settings:** "Show tips" (on/off) and "Reset tips and tours".
  - **Tests:** every guide page parses, every `screen` exists, every screen has at least one page, and every `HelpLink` resolves (a CI check).
  - Done as (A5, A6): the Guide panel opens beside the place (Help for this screen, ⌘? or Ctrl+Shift+/, or any Learn more), follows the screen until the user picks a page there, and closes with Esc back to its opener; inside Connect help stays a dialog. Pages may list `questions` ("How do I…"), which search and ⌘K match and show; in ⌘K, `?` limits results to the guide and `>` to actions. Show tips and Reset tips and tours sit in the guide's footer and in the Help menu and ⌘K (reset also clears tours). An unknown front matter field now fails loading.
- [x] **T17.J2** First-run onboarding (skippable, resumable from Home):
  1. Welcome, with a choice: "Start with a sample project" (recommended) or "Create / open my own".
  2. Framework picker (Web, React Native/Expo, Flutter, iOS, Android, other). It sets the defaults for snippets and CORS.
  3. HTTPS check: it trusts the CA on the Mac and shows the device list with each device's CA state and a fix action.
  4. "Connect your app": the snippet for the chosen framework, plus the QR for a physical device. It waits for the first request and celebrates it ("Your app just called GET /api/v1/products").
  5. Next steps: the Get started checklist on Home.
  - Done as: `guide/Onboarding.tsx` on Home, opened by itself only on a first run and resumed at its step until Finish or Skip; Set up on Home starts it again. The sample start makes the Shop API demo. The framework choice is the first snippet in Connect, and web choices bring Connect's CORS check. The HTTPS step uses the Devices list with its Install actions, and nothing changes until one is pressed. Connect names the first request that arrives after the step opens. Next steps offers the Mocks tour once.
- [x] **T17.J3** Sample project "Shop API demo", created in one click. It shows every feature with realistic data:
  - endpoints with scenarios (normal, empty, 401, 500, slow), a JS handler, data collections, app users and login
  - CMS content in English and Arabic, media, webhooks, SSE, WebSocket and GraphQL
  - a saved request collection with tests, two environments, a snapshot, a disabled proxy target
  
  Each item links to its guide page. "Reset demo" restores it.
  - Done as: the engine preset `shop-demo` (Sam signs in with sampass) holds 20 products, categories and orders; scenarios on GET /products, including empty by a condition; a cart handler; content in English and Arabic; media; SSE; a WebSocket chat; GraphQL; a webhook and a proxy target, both switched off; and the Shop API collection (five requests with tests) with Staging and Production, each with a secret. Home's empty state makes it in one click, starts it and saves the "Fresh demo" snapshot; New backend also offers it. The demo card on Home links each part to its place and guide page, and Reset demo restores "Fresh demo" (the state before is kept as an automatic snapshot).
- [x] **T17.J4** Get started checklist on Home, grouped by level. It tracks progress locally, from real use rather than clicks on the checklist:
  - **Basics:** create or open a project, connect your app, trust HTTPS on a device, switch a scenario, send a request.
  - **Testing:** save a collection, add a test, run the collection, use an environment secret.
  - **Observe and simulate:** replay from Traffic, save a response as a scenario, simulate offline, record with the proxy.
  - **Power:** take and restore a snapshot, connect an AI agent (MCP), share a link, export OpenAPI.
  
  Each item has "Show me": it opens the right screen and runs that feature's tour.
  - Done as (A4): `guide/checklist.ts` and `GetStarted` on Home; flags in `mockrain.usage` from `withUsage` (admin calls that succeeded, and the first request the app did not send). Show me opens the place with its guide page; tours join it in J5. Run the collection, Replay from Traffic, Record with the proxy and Share a link stay hidden until their screens exist.
- [x] **T17.J5** Feature tours: short coach-mark tours (3–5 steps, keyboard-accessible, Esc to exit) for the endpoint Responses tab, the request runner, Traffic, Devices, MCP and Share. A tour starts only from "Show me" or Help, never by itself, apart from the first-run flow.
  - Done as (X6): `guide/Tour.tsx` with `tours.ts` and `tourSteps.ts` for Mocks, Requests, Traffic, Devices and AI agents; Show me on Get started and in the Guide panel starts them. The Share tour waits for the Share screen (phase I).
- [x] **T17.J6** Discovery without nagging:
  - **"Did you know":** one suggestion on Home for a feature this user hasn't tried yet, based only on local usage flags (no telemetry), and dismissible.
  - **"What's new":** shown after an update, linking to the new guide pages.
  - **Shortcuts sheet:** ⌘/ shows the keyboard shortcuts.
  - Done as (A8): `DidYouKnow` on Home (one suggestion, Dismiss hides it for good, off while tips are off) and `WhatsNew` (once per version from `RELEASES` in `guide/discovery.ts`; K4 adds 1.0's notes). The shortcuts sheet is `ShortcutsSheet` (C-phase).
- [x] **T17.J7** Guide content:
  - **Quick starts per framework:** Web (Vite, Next.js), React Native/Expo, Flutter, Swift, Kotlin.
  - **Task recipes:**
    - show an error or empty state in my app
    - test offline and slow networks
    - log in as a test user
    - chain requests with variables
    - run my collection in CI
    - mock some routes and proxy the rest
    - let Claude, Codex or Cursor edit my mocks safely
    - share my backend with QA
    - use real HTTPS on a physical device
  - **Reference:** one page per screen and setting, and the CLI.
  - **Troubleshooting:** CA trust on iOS and Android, `10.0.2.2`, port conflicts, CORS, firewalls and LAN, proxy errors.
  - Each recipe has short screenshots taken from the app by a script, so they stay current.
  - Done as: `guide/quickstart-*` (Vite, Next.js, React Native and Expo, Flutter, Swift, Kotlin), nine `guide/recipe-*` pages, `guide/troubleshoot-*` (adds the Android emulator, CORS, Wi-Fi and firewall, proxy errors), and `guide/reference-*` (CLI, CLI for tests, each Settings section without a page). `pageFor` now opens the page named after the screen. `scripts/guide-shots.mjs` (`yarn screenshots --guide <dir>`) takes one shot per recipe in the screenshots workflow's artifact; the app does not show them, the docs site (J8) can.
- [x] **T17.J8** Docs site: a Mockrain section built from `guide/` (moved with the repo in phase L), with search and per-framework quick starts linked from the app.
  - Done as: `/docs/guide` on the docs site reads `guide/*.md` in place (a second Fumadocs collection; `docs-site/src/lib/guide-source.ts`), grouped by `level` with quick starts first, in site search and `llms.txt`. In the app, Connect's snippet picker links the picked framework to its quick start, the guide page `quickstart-<framework id>` (for example `quickstart-react-native`, `quickstart-web-vite`), opening it in the Guide panel offline; the link shows once J7 writes that page, and a test fails if a quick start id names no Connect framework. A link out to the public site waits until the site has an address (it is not deployed yet). The site now lives in this repo as the `docs-site/` workspace (`mockrain-docs`, Fumadocs): the guide reads `guide/*.md` in place under `/docs/guide/*` (`docs-site/src/lib/guide-source.ts`) and a `/docs/package/*` reference documents the npm package. It builds and tests in CI via `.github/workflows/docs-site.yml` on `docs-site/**` and `guide/**` changes; still not deployed.
- [ ] **T17.J9** Usability check before release: five first-time users (the owner plus colleagues) do five tasks without help: connect an app, show an error state, send and save a request, connect an AI agent, and share a link. Record the time and where they got stuck, then fix the top issues. Done when four of five finish "connect your app" in under 5 minutes.
  - Prepared (2026-12-13): the facilitator script with the five task cards, setup, timing and how to rank issues is `usability/script.md`; each round's results go in a copy of `usability/results-template.md`. The box stays open until a round meets the bar and its top issues are fixed.

### Phase M: fixes from the 2026-12-15 audit (`ws17/m-audit`)

The findings are in `reviews/2026-12-15-app-audit.md`, and each task names its finding IDs. The P1 tasks (M1–M10) come before release, and M10 comes first so the UI fixes after it are checked by screenshot. Each fix ships with its test, and a UI fix also ships with a design shot at 1180 × 760 in dark and light.

- [x] **T17.M1** (SEC-1) Folder trust. Before running handler code from a folder the app didn't create (Open folder, a cloned repo), the app asks once "Trust this folder? Its handlers run as code on this Mac" and remembers the answer by path. Until the folder is trusted, handler routes answer 503 with a problem+json that names the setting, and the rest of the backend works. Folders made by New backend are trusted. An MCP `set_handler` call on an untrusted folder is refused. Done when engine and app tests cover: untrusted gives 503, trust gives 200, the trust is kept across restarts, and MCP is refused.
  - Done as: Folder trust. `serve --require-trust` makes handler routes answer 503 "Folder not trusted" until the folder is trusted; one gate in `HandlerPool.run` covers REST, GraphQL, SSE and MCP, and MCP `set_handler` is refused. The answer is kept by path in the user data home, so a repo cannot trust itself, and `create` trusts. The desktop passes `--require-trust`. The app shows a "Trust folder" banner (owner only), a "Blocked until trusted" chip on handler routes in Mocks, and Settings, Folder trust with Stop trusting (`yard/TrustNotice.tsx`, `settings/TrustSection.tsx`). Tests AC-M1 in engine, Tauri and app. The web dashboard (`npx mockrain web`) asks for trust the same way: folders it starts require trust, and folders it creates are trusted. `mcp <dir>` serving a folder itself also requires trust.
- [x] **T17.M2** (SEC-2) "Listen on your network" in Settings, Server and HTTPS, as the S2 mockup draws it, showing the LAN address. When it's off, the public listener binds `127.0.0.1`. "Public API access: Key" is offered for local backends too, not only on a team server. The backend card says "Reachable on your network at 192.168.x.x" while it's on. Default: on for the Mobile app and Shop demo presets, off for the others. Done when an engine test checks the bind address for both states, and a settings test covers the switch and Key mode locally.
  - Done as: `listenOnNetwork` (missing means on) is set by the presets, with a local access key (`GET /access-key`, `POST /access-key/rotate`). Settings has the "Listen on your network" switch with the LAN address, and Public API access offers Key locally, showing the key with Copy and Rotate (asks first). Connect's snippets add `x-mockrain-access-key` in Key mode. Restart is asked when the switch changes. The backend card (Home, and each row of the backend switcher) says "Reachable on your network at <LAN address>" while the backend runs with the switch on, and "This Mac only" when it is off (`yard/NetworkLine.tsx`). Tests AC-M2 in engine, `SettingsPage.test.tsx`, `snippets.test.ts`, `SnippetsPanel.test.tsx`.
- [x] **T17.M3** (LOC-1) Locale negotiation in the public content API, in this order: the exact tag, then the base language (`ar-EG` → `ar`), then `defaultLocale`, with case ignored (`AR` → `ar`). Without `?locale`, `Accept-Language` is used with q-values. Each item gets `dir` (`rtl`/`ltr`) and the `locale` that was served. An explicit `?locale` that matches nothing, not even by base language, still answers 400. Done when content-public tests cover `ar-EG`, `AR`, `es-419` → `es`, `Accept-Language: ar-SA,en;q=0.5`, and `dir`.
  - Done as: Locale negotiation in the public content API: exact tag, base language, `defaultLocale`, case ignored; `Accept-Language` with q-values; each entry carries `dir` and the served `locale`; an unknown explicit `?locale` still answers 400. `directionOf` is shared from `engine/src/shared/locales.ts`. Engine tests AC-M3.
- [x] **T17.M4** (LOC-2, LOC-3 table) The entry editor's locale tabs wrap, or scroll on their own (with a menu after eight). The editor panel never scrolls sideways. The Fields and locales table keeps its columns with the editor open, and locale chips show the whole code (`pa-Arab`, `ku-Latn`). Done when a test with nine locales asserts every tab is reachable, and the design shot shows the editor with nine locales.
  - Done as: Locale tabs wrap and move past eight into a "More (n)" menu, so every language is reachable and the editor never scrolls sideways. The Fields and locales table keeps its columns, and chips show the whole code. `directionOf` comes from the engine, so `pa-Arab` is right-to-left and `ku-Latn` left-to-right. Tests AC-M4 with nine locales in `ContentEntries.test.tsx` and `entries.test.ts`; the design-shots Shop seed has nine locales (incl. `ar`, `pa-Arab`, `ku-Latn`) and the visit `content-entry-nine-locales` shows the editor at 800, 960, 1180 and 1440.
- [x] **T17.M5** (UI-1, UI-7) Night Yard controls everywhere. The Agents form, the Share dialog, Try it and the request tables, the entry editor's media field, the New backend dialog and the Mocks Export menu use the design's radio, segmented, checkbox, file and menu controls. The legacy global `button`/`input`/`select`/`textarea` rules and the `--panel`/`--border`/`--accent` tokens in `styles.css` are removed (finishes C15). Done when no screen shows a native radio, checkbox or file input (a lint or test that fails on `type="radio|checkbox|file"` without the design class), and the design shots for G2, I2, E4, D3 and New backend match the mockups.
  - Done as: `ui/controls.tsx` holds the only raw radio and checkbox inputs; all sites use Checkbox, Radio, RadioGroup and Switch, the Agents, Share and New backend forms use RadioGroup cards, the media field uses FilePicker and Mocks Export is a MenuButton. The legacy `:root` variables and global form rules are gone. The guard test AC-M5 is `ui/controls.guard.test.ts`. Closed in T17.W9: the baselines of CI run 52153515837 (2026-12-27) show these controls in `agents-access`, `share-dialog`, `mocks-try-it`, `content-entry` and `new-backend`, in the look of `8-familiar.html`, which replaced these mockups. No picture has a media field; its test covers it.
- [x] **T17.M6** (UI-2) The settings switch keeps its 30 × 17 size in a column layout (fix `flex` on `.settings-switch` or the row), and the same fix goes into the S2 mockup in `designs/6-night-yard-screens.html`. Done when a test checks the switch's rendered size, and the S2 design shot shows a readable on/off state.
  - Done as: One Switch replaces the settings, mocks, content and traffic switches, and the S2 mockup `.tog` is fixed (`flex: none; align-self: flex-start`). Test AC-M6 in `ui/controls.test.tsx`; the HTTPS switch reads on and off in the running app.
- [x] **T17.M7** (UI-3) Try it and the request editor are usable at 1180 px. The backends sidebar collapses while a backend is open. Below about 1300 px the request sits above the response. The URL field keeps at least 360 px. Table headers are short ("On", "Name", "Value", "Note"), with the long text as `aria-label`. Done when the design shots for E4 and R1 at 1180 × 760 show the full URL and one-line headers.
  - Done as: Try it and Requests measure their own pane (`ui/useWidth.ts`); below 960 px the request and response become tabs under the URL line, and the URL field keeps `min-width: min(360px, 100%)`. The backends column is gone inside a backend (UX-1). Key and value tables use the one-word headers On, Name, Value and Note, with the long names as accessible names. Closed in T17.W9: the baselines of CI run 52153515837 (2026-12-27) show the whole address and heads of one line at 1180 px in `mocks-try-it` and `requests-response`.
- [x] **T17.M8** (ENG-1) Built-in endpoint types (`auth` login, refresh, OTP and the others) publish their body schema, so the Request tab and `/__docs` show the real rules. Try it fills in an example body (the first seed user's login for `auth` login). Done when a test shows `POST /auth/login` listing `username` and `password` as required, and Try it sending the example gets 200.
  - Done as: Built-in endpoint types (auth, users, graphql) publish a body schema and a working example through `GET /__admin/endpoints/:id/request`, `/__docs` and the OpenAPI export; login's example is the first seed user. The Request tab lists the built-in rules with "A body is required", and Try it fills the example body (`mocks/useRequestRules.ts`, `RequestTab.tsx`, `TryItTab.tsx`). Tests AC-M8 in engine and `mocks/builtinRules.test.tsx`.
- [x] **T17.M9** (DX-1) The dev engine is always current. In debug builds, `tauri dev` runs the engine from source (`node engine/src/cli.ts`), or refuses a sidecar older than `engine/src` with a message that says to run `build:sea`. The app logs which engine it started and its version. Done when `engine.rs` tests cover a stale sidecar.
  - Done as: In debug builds the engine runs from source (`node engine/src/cli.ts`) when Node 24+ is found; without Node a sidecar older than any file under `engine/src` is refused with the `build:sea` command, and the startup log names the resolved engine path, how it started (from source or bundled sidecar), the engine package version and, when git is there, the source commit. Release builds are unchanged. `engine.rs` tests AC-M9 cover from-source, stale, current and no-engine cases.
- [x] **T17.M10** (TEST-1) The design check is a real gate. `local-backend-design-check.yml` runs on every PR that changes `apps/local-backend/app/**`, adds 1180 × 760, and covers the G (Agents) and I (Share) screens. It compares each shot with a committed baseline and fails above a set pixel difference, with the diff images attached. Done when a deliberate one-pixel change to a token fails the check on a test PR.
  - Done as: `design-shots.mjs` takes the visits at 1280, 1180 and 800 px in dark and light and has `--compare <dir>` (dependency-free pixel diff, `diff-*.png`, `compare.json`, exit 1 above 0.1% of pixels). The workflow compares with `app/design-baseline/` and attaches the diffs; `update-baseline` makes the baselines. The baselines in `app/design-baseline/` come from CI run 50483129176 (`update-baseline`, 234 shots). Proof: draft PR #219 moved `--md-s2` from 4px to 5px and the check failed (run 50485275887: 233 of 234 shots differ, for example 4.04% of the pixels), and the PR was closed unmerged. The baselines must be made in CI and committed, then a one-pixel token change on a test PR must fail the check.
- [x] **T17.M11** (SEC-3, ENG-2) Safer preset defaults. Presets set `auth: "bearer"` on POST, PATCH and DELETE, and allow CORS from `http://localhost:*` and `http://127.0.0.1:*`. A preflight that CORS blocks answers 403 problem+json naming the CORS setting, not a bare 405. Done when preset tests check the auth and CORS settings, and an engine test checks the blocked preflight.
  - Done as: Non-template presets set bearer auth on CRUD writes and allow CORS from `http://localhost:*` and `http://127.0.0.1:*` (port wildcard added in `cors.ts` and the schema). A preflight that CORS blocks answers 403 "CORS blocked" problem+json that names the setting. The `mobile-app` preset is unchanged. Engine tests AC-M11.
- [x] **T17.M12** (ENG-7) The certificate follows the network. The engine notices when the LAN address is missing from the certificate's SANs (at start and when the network changes). S2 and the backend card then say "Your network address changed: make a new certificate", with the button. Done when a test with a fake interface list flags the missing address.
  - Done as: `GET /certs` (cert-info) carries `missingAddresses`; in the desktop shell `backends.rs` reads `cert.pem` only as a small plain file and checks the primary LAN address against its SANs. When the certificate lacks the address, the backend card also says "Network address changed" with a link to Settings. The HTTPS card says "Your network address changed. Make a new certificate so phones trust it." with a Remake certificate button. Tests AC-M12 in engine, `backends.rs` and `SettingsPage.test.tsx`. Only the primary LAN address is checked, not every interface.
- [x] **T17.M13** (LOC-3) The content editor uses the text face, not the monospace face, for text and Markdown in right-to-left locales (Arabic joining stays intact), and the design's file picker for media fields. Done when the D3 design shot in `ar` shows joined Arabic in both the editor and the preview.
  - Done as: The rich-text editor uses the text face, not the monospace face, for right-to-left locales (`entries-text`, `--md-ar`), and media fields use the design's FilePicker. Test AC-M13 in `ContentEntries.test.tsx`. Closed in T17.W9: `content-entry-arabic` in the baselines of CI run 52153515837 (2026-12-27) was looked at, and the Arabic is joined in the editor and in the preview.
- [x] **T17.M14** (UI-4) Skeletons, not "Loading …" text (X4): one skeleton per place (Mocks, Content, Requests, Traffic, Settings), shown only on the first load and kept out of revisits by the query cache. Done when no `Loading …` text is left in `app/src` outside tests, and a test shows the skeleton on the first load only.
  - Done as: Skeletons replace every "Loading …" text: place fallbacks (`PLACE_SKELETONS`) and in-screen `data === undefined` states. Tests AC-M14: the skeleton shows on the first load, not on a revisit with cached data, and a source scan finds no "Loading " text.
- [x] **T17.M15** (UI-5) Navigation matches. ⌘1 to ⌘n follow the rail order. Agents and Share get shortcuts and View menu entries. Traffic and Settings highlight the rail item they belong to (Home, until the owner decides otherwise). Done when `registry.test.ts` asserts that shortcut order equals rail order and that the menu and the palette agree.
  - Done as: ⌘1 to ⌘6 follow the rail (Home, Requests, Mocks, Content, Agents, Share); Traffic and Settings take ⌘7 and ⌘8; Agents and Share have View menu and palette entries; Traffic and Settings light Home in the rail. `registry.test.ts` checks the order and that the menu and palette agree.
- [x] **T17.M16** (UI-6) One nudge at a time. Home shows at most one of "Did you know", a tip, or the Get started list. Each screen shows its tip only on the first visit, and "Hide all tips" sits in Settings. Done when a test seeds a fresh profile and counts one nudge per screen.
  - Done as: Home shows one nudge at a time (setup, the demo card, Get started, Did you know, or the tip). A tip shows in the session where it first appears and not after (`mockrain.tips.seen`). Hide all tips and Show tips sit at the foot of Settings; resetting tips clears the seen list.
- [x] **T17.M17** (UI-8) Add `core:window:allow-internal-toggle-maximize` (or `core:window:default`) to the window capability, so a double-click on the title bar maximizes the window. Done when the capability test lists it and the dev log has no permission error.
  - Done as: `core:window:allow-internal-toggle-maximize` is in `capabilities/default.json`, so a double-click on the title bar zooms the window. `tests/capability.rs` lists it (AC-M17). Verified live on the debug build: a double-click on the empty title bar zooms the window to fill the screen and a second double-click restores it.
- [x] **T17.M18** (UI-9) Share dialog: "Team members" shows only when a team server is connected. When `cloudflared` is missing, the dialog shows the install command (`brew install cloudflared` on macOS) and a link, and Share stays disabled with a reason. Done when SharePanel tests cover both.
  - Done as: The Share dialog offers "Team members" only when a team server address is saved on this computer (set by "Share through a team server…" or by a successful team share), because the app has no other "connected" signal on desktop. When `cloudflared` is missing, an alert shows `brew install cloudflared` (macOS only) with Copy and an "Other ways to install cloudflared" link with Copy link, and the Share button is disabled with that reason (`share/SharePanel.tsx`, `share/teamServer.ts`). The "Who can open it" radios are left-aligned cards. Tests AC-M18 in `Share.test.tsx`.
- [x] **T17.M19** (GAP-3) Agents as in the G2 mockup: a named token per agent with "used … ago" and Revoke, a choice of stdio or HTTP transport with matching snippets, a Connected list (live or idle), and the tool chips for the chosen profile. Done when revoking one agent's token stops only that agent (engine test), and the G2 design shot matches the mockup.
  - Done as: A named, hashed, revocable token per agent (`/__admin/mcp/agents`, `/mcp/connections`); the MCP HTTP endpoint accepts the shared token or an agent token. The Agents place lists each agent with its profile and "used … ago" and Revoke (asks first), Add agent (name, profile, then the token shown once with Copy and a matching setup), a stdio or HTTP choice with matching snippets (stdio: `MOCKRAIN_MCP_TOKEN` and `npx mockrain mcp <dir>`), a Connected list (live or idle) and tool chips for the profile. `mcp <dir>` serving a folder itself checks `MOCKRAIN_MCP_TOKEN` against the agent list (a revoked token is refused, the profile narrows its tools) and needs folder trust. Every value in a shell snippet is single-quoted (`lib/shell.ts`). Owner only. Tests AC-M19 in engine, `AgentsScreen.test.tsx`, `agentTools.test.ts`. `mcp <dir>` serving a folder itself checks the agent token (a revoked or unknown one is refused) and narrows to the agent's profile. Closed in T17.W9: the baselines of CI run 52153515837 (2026-12-27) have `agents-access`, with two agents, their profiles, Revoke and the tool chips. The mockup has the older look, and the parts are the same. The Connected list is below the picture; its test covers it.
- [x] **T17.M20** (GAP-1) Scenario rotation per route: Matching (today's behaviour), Sequential (in order, back to the first after the last, reset on restart or by "Reset rotation") and Random. Done when engine tests cover each mode and the reset, and Responses shows the mode.
  - Done as: `rotation` (matching, sequential, random) per route, and `POST /__admin/endpoints/:id/rotation/reset`. Responses has a Rotation segmented control that saves the mode at once (matching removes the key) and a Reset rotation button. The engine logs rotated hits as `matchedBy: 'rotation'` and Traffic labels them "Rotation (sequential/random)". Tests AC-M20 in engine and `ResponsesTab.test.tsx`.
- [x] **T17.M21** (GAP-2) Realistic fake values for seeds and dynamic values: names, emails, phone numbers, addresses, images, lorem and dates, with a seed for repeatable output, plus "Generate N rows" in Tables. This adds a dependency (for example `@faker-js/faker`), so it needs owner approval and a separate `deps` commit. Done when engine tests check repeatable output for a fixed seed.
  - Done as: In-house seeded fake data (`fake.ts`) with `{{fake.*}}` helpers, local placeholder pictures and `POST /__admin/content/tables/:table/generate`, with no new dependency, so the owner-approval and `deps` commit do not apply. Tables has Generate rows… in its ••• menu (count 1 to 1000, optional seed; it reports the seed) and the dynamic-values help lists the twenty helpers. Tests AC-M21 in engine, `TablesScreen.test.tsx`, `placeholders.test.ts`.
- [x] **T17.M22** (P3 bundle) LOC-4: `directionOf` reads script subtags (`-Arab`, `-Hebr` and `-Thaa` are RTL, `-Latn` and `-Cyrl` are LTR), and there's a locale fallback chain. ENG-5: a 404 under a `basePath` suggests the prefixed path. ENG-6: document why bad credentials return 400, or switch to 401 behind a compatibility flag. UI-10: the New backend dialog fields line up, Traffic's chart gets its full width, the tip banner stays inside its column, and "Backends 1/1" reads "1 of 1 running". SEC-4: MCP starts in Read only. DOC-1: settle C17 against `spec.md:83`. Done when each item has its test or doc change.
  - Done as: LOC-4: `directionOf` reads script subtags and the locale fallback chain exists (engine, WP1). ENG-5: a 404 under a `basePath` suggests the prefixed path. ENG-6: documented in recipe-test-user. SEC-4: MCP starts Read only (`DEFAULT_PROFILE`; saved profiles are kept). UI-10: the New backend fields line up, the Traffic chart spans its width, tips stay in their column, and the sidebar reads "Backends · 1 of 2 running". DOC-1: C17 in `designs/screen-ids-night-yard.md` is marked superseded by `spec.md` (the web dashboard stays, as `npx mockrain web`), because the CLI ships `web` and the design check uses it.
- [x] **T17.M23** (UX) Make the app easier to use and less busy, at every width. Implement UX-1 to UX-23 from [`reviews/2026-12-15-ux-review.md`](reviews/2026-12-15-ux-review.md). This removes the Backends column inside a backend (the switch moves to the breadcrumb), simplifies Mocks, Requests, Home, Connect and Settings, adds layout rules for 800, 960, 1180 and 1440, fixes AA contrast for faint text, and fixes saved requests in the web build and port clashes. Done when each UX item's own "Done when" passes and the design shots at 800, 960, 1180 and 1440 show no overlap or sideways scroll.
  - Done as: UX-1 to UX-23 are implemented (reports `wp5-report.md` and `wp6-report.md`): the Backends column is gone inside a backend and the switch moved to the breadcrumb; Mocks, Requests, Home, Connect and Settings are simpler; layout rules cover 800, 960, 1180 and 1440; faint text passes AA; saved requests open in the web build; a port clash offers "Use port N" (`yard/UsePort.tsx`, `suggestedPort` carried by the Tauri `BackendStatus`). UX-15 finishes with Collections and History as one list with a switch and Environments in a toolbar menu on ⌘E. Layout check: see `wp6-report.md`. The port-change notice (UX-4) reaches the user: the Tauri create path and the hub return `portChange`, and New backend shows "Port 8443 was taken, so <name> uses 8444." Connect hides phone addresses and QR codes while Listen on your network is off. A rotated scenario is logged and labelled as matched by rotation.

### Phase S: Studio 2 redesign (Mockrain, 2026-12-19)

The owner asked for the Mockrain look from `designs/7-studio-2.html` ("Mockrain · Studio 2"), with very good UI and UX,
and response scenarios that work like Postman's saved responses. The design file is a clickable prototype: its data,
QR codes and addresses are samples, and its text is design reference only. Every feature in the current app keeps a
home; this phase changes how screens look and are laid out, not what the engine does.

- [x] **T17.S0** Design file and tooling: `designs/7-studio-2.html` in the repository, and the design check can publish
  new baselines to the `screenshots` branch when the account's artifact storage is full.
  - Done as: the design file is in `designs/`, and `design-check.yml` copies the PNG baselines to `design-run-<id>/` on
    the `screenshots` branch when `update-baseline` is on.
- [x] **T17.S1** Studio 2 colours: the light and dark palettes (`--bg`, `--side`, `--ink`, `--mut`, `--line`, `--tint`,
  `--soft`, `--brand`, `--green`, `--red`, `--gold`, `--blue`), indigo as the accent, gold for warnings. Every text
  colour keeps AA contrast on its background in both tones. The type scale and radii move to S2, the dark code editor
  to S3, because they change layout.
  - Done as: the `--md-*` token names stay, with the Studio 2 values from `designs/7-studio-2-tokens.json`; `live` is
    the indigo accent and a new `warn` token carries the amber for warnings, unsaved dots, starting states, the
    simulation bar, one-time values and PATCH. `tokens.test.ts` checks every colour against the file and AA contrast,
    and the design baselines were taken again.
- [x] **T17.S2** Shell: the light sidebar with the Mockrain mark and wordmark, the backend card (name, running dot,
  port, switch), Workspace, a Develop group (Routes, Requests, Traffic, Data and content, Simulate), then Agents,
  Share and Settings, and Quick guide in the footer. The top bar holds the sidebar toggle, the backend crumb, the page
  title, Quick open (⌘K), the theme switch and Connect.
  - Done as: `yard/Rail.tsx` is the Studio 2 sidebar, 236 px, full height on the left, with the mark, a card for the
    backend in use (state, name, port; on the Workspace the backend and running counts), the places in the design's
    order and Quick guide at its foot; below 1020 px it keeps only the icons, named by their titles. Simulate opens the
    Simulate section of Settings until S5. Mocks is called Routes and Content is called Data and content everywhere,
    the guide included. The top bar is 62 px with Quick open and a light and dark switch. The backend switch stays in
    the top bar's crumb. ⌘1 to ⌘8 are unchanged.
- [x] **T17.S2b** Shell polish: the sidebar resizes from 207 to 320 px and hides with a shortcut (⌘B on macOS; Ctrl+B
  already toggles the Backends list on Windows and Linux), the type scale (13 to 14 px body, 29 px page titles), 8 px
  control radius and 12 to 13 px panel radius.
  - Part done (2026-12-20): the sidebar's edge drags its width from 207 to 320 px (arrow keys, Home and End too;
    a double click goes back to 236), and "Show sidebar icons only" keeps just the icons (⌘B on macOS, Ctrl+Shift+B
    on Windows and Linux). Both are kept for the next launch.
  - Part done (2026-12-20): text is 13 to 14 px (fs-base 13, fs-md 13.5, fs-lg 14), page titles use fs-page
    (29 px in a wide window, down to 22 px), controls have an 8 px radius and panels 12 px. With this, S2b is done.
- [x] **T17.S3** Saved responses, one click: the response the app gets can be switched in one click, with Undo, and
  every route starts with Not found, Rate limited and Server error beside its own saved responses.
  - Done as: `mocks/ActiveResponse.tsx` puts **Active response** above the route's tabs: Normal (with its status), the
    route's own scenarios and the engine's built-in `notFound`, `rateLimited` and `serverError` (any other built-in
    shows while it is pinned), each with its status. Choosing one pins it through `/scenarios/:id` at once; the notice
    has Undo; Normal unpins. The routes list names a pinned built-in by its label and status. Viewers see it read-only.
- [x] **T17.S3b** Routes table and open row: the routes table (Endpoint, Active response, Delay, Actions) with filter,
  method and status filters, and a count; a row opens below it with the route's saved responses on the left and the
  dark JSON editor (status, delay, Format, validity) on the right; Test response sends a draft without changing what
  the app gets; Save only, Set active and Discard. Conditions, rotation, Then and checks stay reachable from the open
  row.
  - Part done (2026-12-20): the routes list filters by words, method and last status (or "Not called yet" and
    "Pinned response"), shows "x of y", says "No route matches" with a Clear the filter button, and the arrow keys move
    over the matching routes only.
  - Part done (2026-12-20): Save and set active saves a scenario and pins it in one step (PR 9).
  - Changed (2026-12-20, owner's choice): the Routes screen keeps its list beside the route instead of a full-width
    table. Each row shows what the app gets (Normal and the usual status, or the pinned scenario) and the delay under
    the path.
  - Part done (2026-12-20): Test response. `POST /drafts` keeps the selected scenario, saved or not, for ten minutes
    and gives a token; the route's example request is sent with it in `x-mockrain-draft`, and the Responses tab shows
    the status, time and body. Nothing is saved or pinned. With this, T17.S3b is done.
- [x] **T17.S4** Requests, Traffic and Data and content in the Studio 2 layout.
  - Done as (2026-12-20): no separate restyle was needed. With the Studio 2 tokens (S1) and shell (S2) these screens
    already have the Studio 2 header, section list, filters and tables; the design baselines show them.
- [x] **T17.S5** Simulate as its own place: network, delays, faults and test mode, with the simulation notice.
  - Done (2026-12-20): Simulate in the sidebar opens the backend's Simulate page on its own, titled Simulate, with no
    Settings section list; Settings no longer lists it. Open Simulate on the notice and Automated tests open the place.
- [x] **T17.S6** Workspace, Settings, Agents and Share in the Studio 2 layout.
  - Done (2026-12-20): Workspace and Settings took the Studio 2 page title with the type scale (S2b). Agents and Share
    now open the same way: the page title, then one quiet line on what the place is for, and Share's backends sit in
    one panel.
- [x] **T17.S7** New design baselines at 1280, 1180 and 800 px, light and dark, and a design review of every screen.
  - Done (2026-12-20): the 39 visits were reviewed at 800 px light and the changed screens at 1280 px dark and light.
    One fix came out of it: in-text links (help links, Open Settings, Add a target) were plain text, and now show in
    the accent colour, underlined; a table cell that opens its row still reads as its text. Each S PR took the
    baselines again, so they are current. Known and left as is: below 900 px the Settings sections scroll sideways.
- [x] **T17.S8** Finish Studio 2: the gaps left between the app and `designs/7-studio-2.html`, What's new and About as
  places, and a check of the main flows in a real browser.
  - Part done (2026-12-22): What's new and About sit at the sidebar's foot; the backend card switches backends; pages
    use the panel tone as their canvas; New backend and New route use the accent; the palette, menus and sidebar share
    their names; Simulate has ⌘9. The flow check found and fixed Settings refusing the presets' own `:*` origins,
    unsaved edits lost on leaving a screen (Settings, routes and the welcome message keep them and merge with what was
    saved since; records and entries ask first), and Settings links that did nothing inside Simulate.
  - Until K4 sets a version, About says "Development build" and the release notes carry a name and a date.
  - Left: new design baselines from CI. Not built, for the owner to decide: the design's pinned routes and the counts
    beside Routes and Traffic. Routes keeps its list beside the route (owner's choice, S3b).
  - Closed (2026-12-25): the owner replaced Studio 2 with the Familiar workspace. New baselines come with T17.W9; counts
    beside places and routes are part of T17.W2 and T17.W3.

### Phase W: the Familiar workspace (`ws17/w-<slug>`, 2026-12-25)

The owner drew a new workspace, `designs/8-familiar.html`, and it is the design of record now
([ADR-023](../../adr/023-familiar-workspace.md)). It replaces the look and the layout of Studio 2. The engine and the
features stay as they are. Open the file in a browser: it is a working sample, and how it behaves is part of the
design. Its colours are in `designs/8-familiar-tokens.json`, its logo in `docs/brand/familiar/`.

The file's data and some of its words belong to the sample. "Demo", "Simulated", "This preview runs entirely in your
browser", "Sample local address" and "Reset demo" never ship.

**Where everything lives.** The owner decided that every place stays:

| Place | Opens from | What is in it |
| --- | --- | --- |
| Routes | bar, ⌘1 | the route tree, a tab per open route, the request, the mock response, the last response |
| History | bar, ⌘2 | every request sent from Mockrain: from Requests, from a route, and draft tests |
| Traffic | bar, ⌘3 | every call the backend received, the server log, Send to app |
| Simulate | bar, ⌘4 | delays, network, faults, test mode |
| Data | bar, ⌘5 | tables, users and tokens |
| Content | bar, ⌘6 | entries, content types, languages, media |
| Requests | bar, ⌘7 | collections, environments, the request editor, runs |
| Help | bar foot, F1 | how to do the common things, the guide, shortcuts, the tour |
| Workspace | the backend's name, More, ⌘0 | every backend, Start, New backend, Import |
| Settings | More, ⌘, | as today, with its section list |
| Agents, Share, What's new, About | More | as today |

All of them open from Quick open (⌘K). Windows and Linux use Ctrl where macOS uses ⌘.

**Rules for every task of this phase**
- Nothing is lost. `yard/coverage.ts` stays green; when a feature moves, its entry moves with it. An entry is never
  deleted.
- Every screen works at 1280 × 800, 1180 × 760 and 800 × 600, and the web dashboard also at 740 and 390 px wide:
  nothing overlaps, nothing is cut off, the page does not scroll sideways (`design-shots --layout`).
- Both tones. Text meets WCAG AA. A status always has a word or a number beside its colour.
- Everything works with the keyboard. The tree is an ARIA tree, the route tabs and the request tabs are tab lists, an
  expandable row is a button with `aria-expanded`. Focus is always visible. Reduced motion is respected.
- The guide pages, tours, picture scripts and changelog change in the same pull request.
- W1 removes the picture baselines, because every screen changes. The design check goes on taking the pictures and
  showing them on each pull request. W9 takes the baselines once and turns the comparison on again.
- Order: W1, W2, W3a, W3b, W3c. After that the shared parts (`styles.css`, `design/`, `ui/`, `components/`) are frozen,
  and two lines of work can run side by side: W4 then W6, and W5 then W7. Then W8 and W9.
- Only phase N changes the engine, and only it regenerates `app/src/api/admin-api.gen.ts`.

- [x] **T17.W1** Colours, type and logo.
  - The `--md-*` tokens take the values of `8-familiar-tokens.json` in both tones, with the new names `solid`,
    `solid-hover`, `on-solid` and `syntax-key`, `syntax-string`, `syntax-number`. The bar is 80 px, the header 56 px and
    the status bar 34 px. The system's own font comes first.
  - Buttons as in the file: filled (`solid`, white text in both tones), outlined, and quiet. Hover and selection use
    the tint with the accent as text.
  - The ribbon logo replaces the old mark in the app, the npm package, the docs site, the web dashboard's tab icon and
    the app icons, with a wordmark for light and one for dark. `docs/brand/README.md` says how each is made.
  - **Done when** W1-AC-1: `tokens.test.ts` takes every colour from the new file, checks AA on every surface and tint
    it is used on, and 3:1 for control borders. W1-AC-2: a test finds no Studio 2 colour left in the app's CSS.
    W1-AC-3: the app icon is readable at 16, 32 and 1024 px on a light and a dark background.
  - **Done as** The compact rail uses 80 px. The wide sidebar keeps its labels until W2 adds the new bar and
    status row. Filled actions stay white on violet in both tones. The ribbon stays clear with rain at 16 and 32 px.
    W9 takes new picture baselines after the screens change.
- [x] **T17.W2** The shell: header, bar, More, status bar.
  - [x] Dashboard follow-up (2026-12-29). Browser Back and Forward restore places through the leave guard. Traffic identifies schema reads by the dashboard. Missing WebSocket routes use the HTTP 404 wording.
  - **Header:** the wordmark, Show or hide routes, the backend's name, its state, Quick open in the middle, Connect,
    light or dark. On macOS it leaves room for the window buttons, and its empty parts drag the window on every OS.
  - **The backend's name** opens the list of backends with their state, Workspace, New backend and Import.
  - **The state pill** says "Running · :8443", "Stopped", "Starting" or "Could not start", with a shape for each. It
    opens Start, Stop, Restart, Change port, Copy base URL and API documentation. The simulation notice of X5 becomes a
    second pill, "Simulating: 1500 ms delay", which opens Simulate.
  - **The bar** as in the table above, in this order, with a thin line between Simulate and Data. In a window lower
    than 720 px its buttons get smaller, so that all of them fit in 600 px without scrolling. Below 740 px (web only)
    it becomes a row under the header.
  - **The status bar:** "Traffic · 3" (calls since the backend started, opens Traffic), the delay (opens Simulate),
    unsaved drafts when there are some, "⌘ Enter to send" on Routes and Requests, Help.
  - A stopped or failed backend still opens. Each place then says what is wrong, with Start or the fix, as today.
  - ⌘B (Ctrl+B) shows and hides the routes. The old commands for the sidebar's names and the Backends list are gone.
  - **Done when** W2-AC-1: every place opens from the bar, More, Quick open, the menu and its shortcut, and a test
    checks that the five lists agree. W2-AC-2: a window saved by the version before opens the same place of the same
    backend. W2-AC-3: at 800 × 600 every button of the bar is visible. W2-AC-4: no feature of `coverage.ts` lost its
    home.
  - **Done as** `app/src/yard/header/`, `bar/` and `status/`; `useNavigation.ts` is the one way to go somewhere, and
    `places.ts` the one list of places. `Rail`, `Toolbar`, `BackendSwitcher` and `SimulationNotice` are gone.
    - Every button of the header runs a command of the registry, so its error shows where the others do and what cannot
      run now says why. New commands: Change port and Import an API file. "Copy address" is now "Copy base URL".
    - The name's list also has Open folder and Stop all backends, which the old Backends list had.
    - The simulation pill opens a small panel (what is simulated, Open Simulate, Turn off with Undo), because Turn off
      must stay one step away.
    - "⌘ Enter to send" shows on Requests only. Try it in Routes gets that key with the address line of W3b, and the
      hint must come with it. The hint also shows while no request is open, when the key has nothing to send.
    - A network preset shows by its name in the status bar ("Slow 3G"), since its delay is not one number.
    - On the Workspace and the pages of More the header says "All backends", without a state or Connect.
    - Up to 740 px the header keeps every button, as an icon with its full name for a screen reader.
    - `design-shots.mjs` measures the bar in every picture, so the design check in CI fails when a button is hidden.
- [x] **T17.W3a** Routes: the tree and the tabs.
  - **The tree:** folders come from the route's first tag, else from the first part of its path. A folder shows its
    count and folds; what is folded is remembered per backend. The filter matches method, path and summary and opens
    folders with a match. Method, last status and "Pinned response" stay as filters behind one button. A route whose
    response is not Normal shows that status. The menu keeps Send, Duplicate, Copy URL, Copy as cURL and Delete with
    Undo. The width is 170 to 345 px, by dragging or with the arrow keys, and is remembered.
  - **Below 940 px** the tree is hidden, and the button in the header opens it over the page.
  - **Tabs:** opening a route opens a tab, or goes to the tab it has. "+" opens a route or makes a new one. A tab with
    unsaved edits has a dot, and closing it asks first. The open tabs are remembered per backend. In the desktop app
    ⌘W closes a tab, and the menu's Close Window becomes ⇧⌘W; in the web dashboard the browser keeps ⌘W.
  - **Done when** W3a-AC-1: two routes keep their unsaved drafts while the person moves between their tabs, and closing
    one asks. W3a-AC-2: the tabs, the folded folders and the width come back after a restart. W3a-AC-3: with 500 routes
    the tree filters and scrolls without a delay a person can see.
  - **Done as** `components/Tree`, `SidePane`, `Tabs` and `ConfirmDialog` (they know nothing about routes, and a test
    keeps it so), with `mocks/RouteTree`, `folders.ts`, `routeTabs.ts`, `useRouteTabs` and `drafts.ts`. The signal store
    is version 4: per backend it holds the open tabs, the active one, the folded folders and the width.
    - Add routes and Duplicate have no tab, because only a route that exists has one. They show beside the tree. Edit
      shows inside the route's own tab.
    - Save in the question saves everything of the tab with one call. Edits that cannot be saved keep their tab, and a
      message says why. Closing several tabs asks once.
    - The first visit opens the first route. When a person closes every tab, Routes says that no route is open, also
      after a restart. A route that is gone leaves without a message, but when it had unsaved edits a message offers
      Undo.
    - Two windows on one backend: the tabs of the window that changed them last are kept.
    - Hits show in the row's tooltip and its name for a screen reader, and in the route's heading, so that a path has
      the full width. A path that is too long is cut in the middle, and the tooltip has all of it.
    - Escape in a filter with words clears the words first, then closes the tree.
    - ⌘W, ⇧⌘W and ⌃Tab work in Requests too. While a question about unsaved edits is open, ⌘W does nothing.
    - 500 routes in 60 folders, in Chromium with the processor slowed down 4 times: the filter needs 12 to 36 ms, and
      scrolling keeps 60 frames a second. So all rows are drawn, with `content-visibility`.
    - Edits in Try it were not kept between tabs. W3b changed that.
- [x] **T17.W3b** Routes: the address line, the request and the last response.
  - **The address line:** method, the full address with the values of Params filled in, Copy, Send (⌘ Enter).
  - **Request tabs:** Params · n, Headers · n, Body, Mock response, Rules, Checks, Settings. A tab with nothing in it
    says so in one line; there are no empty tables.
  - **Last response:** status, time, size, Copy, Open in Traffic; Body, Headers and Request; where it came from ("Try
    it · Normal", "Draft · Server error"). Before the first call: "Send a request to inspect the result." The line
    between the request and the response can be dragged.
  - **Shared parts.** The tree, the tab strip, the address line, the request tabs and the response live in
    `components/`. They take what they show as props and import nothing from `mocks/`, because Requests uses them too
    (W6). A lint rule or a test holds this.
  - **Done when** W3b-AC-1: the address line is at least 360 px wide at 1180 px, and never cut without a way to read
    it. W3b-AC-2: Send works from every tab with the shortcut, and the response says which one the app would get.
    W3b-AC-3: the shared parts have no import from a place.
  - **Done as** `components/AddressLine`, `ViewTabs`, `ResponsePanel`, `NamedValues` and `BodyText` (a test keeps them
    free of `mocks/`), with `mocks/RouteDetail`, `CallViews`, `LastResponse`, `useCalls` and `useRouteCall`, and
    `hooks/sendCommand` for the key. The signal store is version 5: per backend it also holds where the line is.
    - Params, Headers and Body are the call and say so. They start from what the route describes, stay in memory while
      the tab is open, and never change the route. They are not unsaved edits, so closing the tab asks nothing. Undo of
      Delete brings them back.
    - Nothing of a call is written to disk by the app, because a header or a param can hold a secret. The panel hides
      the value of Authorization.
    - Rules has what a request must look like, Mock response the scenarios, and Settings the form that Edit opened. W3c
      rebuilds these three. The facts of a route (kind, hits, last status, delay) moved from its title to Settings.
    - Test response, and Send in the tree's menu, show their result in the same panel ("Draft · declined").
    - The last send wins. A call of another tab goes on, and its tab is marked while it runs. Cancel stops the wait;
      the backend may have got the request.
    - Send tells about a missing param or a body that is not valid JSON before the call, and sends all the same.
    - GraphQL, WebSocket, server-sent events and captured webhooks keep their own view as the first tab, with the
      address and Copy but without Send. The panel shows there only after a test of a response.
    - Below 940 px wide, or 640 px low, it is one column. The address stays at the top, and Send brings the response
      into view.
    - Send goes through `POST /try`, so the history has it. "Open in Traffic" needs the request in the engine's log,
      which keeps the last 500; without it the button is off and says why.
    - Quick open lists "Send GET /products" only after a word is typed. Its list with routes first is W5.
    - After Escape, Tab leaves a JSON editor. The list of shortcuts says it. The next visit indents again.
- [x] **T17.W3c** Routes: the active response, the mock response, and everything about a route.
  - **Active response:** one button per response with its status and name, Normal first, then the route's own, then
    Not found, Rate limited and Server error. Choosing one changes what the app gets at once, with Undo. Then
    "New response" and the choice between Matching, In turn and Random.
  - **Mock response:** the editor for the active response, with Format, Reset, Test draft and Save, and its state:
    Saved, Unsaved draft, Invalid JSON. One line above holds status, delay, headers, conditions and what happens
    after. When Normal is made from a table, a handler or the sign-in, it says so, shows an example and links to it.
  - **Rules** is what a request must look like, with the wrong and missing fields. **Settings** is everything about the
    route itself: path, method, kind, table, sign-in, delay, faults, folder.
  - GraphQL, WebSocket, server-sent events and captured webhooks keep their own views under the same tabs and address
    line.
  - **Done when** W3c-AC-1: a person opens a route, sends it, picks Server error, sends again and sees 500, without
    leaving the screen (Playwright). W3c-AC-2: an invalid JSON cannot be saved, and the message says where it breaks.
    W3c-AC-3: every kind of route can be made, changed and tried without opening `backend.json`.
  - Done as (2026-12-26): `mocks/ActiveResponse`, `mocks/MockResponse`, `mocks/RouteForm` with its fields, and
    `mocks/useSaveRoute`, the one way a route is saved. Choices where the plan left them open:
    - The selected button is what the app gets. While the route takes turns, a button "In turn" or "Random" is there and
      selected. Normal goes back to Matching too, and one Undo restores both.
    - The editor follows a response that is chosen in this window. "Response" in its line edits another one without a
      change for the app. An unsaved draft stays when another response is chosen or the file changes, and Save writes
      only the response that shows, on the route as it is now.
    - Deleting or renaming a response changes the ones that hand over to it, and the active one. Delete has Undo.
    - The arrow keys choose too, one response after the other, as radio buttons do. Undo goes one step back.
    - Send uploads a small text file, because the call holds text. A picture or several files go through Requests.
    - Fail once is an own response `failOnce` (500, then Normal). It is let go when it was sent.
    - Typing in an example makes it a response that is written. A built-in one becomes the route's own with the first
      Save, and says so before.
    - The status, body and headers of a fixed response are in Mock response, and in the form only for a new route. The
      delay of Normal is a setting of the route.
    - WebSocket has no active response, because the engine sends none there. Only fixed responses can have rules of their
      own; the other kinds show what was wrong in the last request.
    - A new kind for a saved route drops the settings of the old kind and says so. The responses stay.
    - `yard/coverage.ts` names the place of every setting of the engine, by kind, and `routeSettings.test.tsx` compares it
      with the engine's schema. Every route of the `mobile-app` preset is opened and saved byte for byte.
    - The status for a wrong request and for a wrong password are chosen in Settings, Responses, for the whole backend.
    - Calls of the app itself are found with `GET /runner/history` by method, path, status and time. A team server keeps
      no history, so there such a call counts as one of your app after a restart. (Written here first: the desktop app
      sends past the history. It does not: Send goes through `POST /try` there too.)
    - W3c-AC-1 and W3c-AC-2 are walked in a real browser by `scripts/route-walk.mjs`, which `design-shots.mjs` runs after
      its pictures.
    - Traffic and Requests still say "Save as scenario". W4 changed the words in both.
- [x] **T17.W4** Traffic and History.
  - One table for both: time, method and path, status, source, and in Traffic also the response's name and the
    duration. Newest first. A filter for words, one for the status, Reset filters, and the count.
  - A row opens in place, with the request and the response side by side, headers and bodies, Copy response, Open
    route, Send again, Copy as cURL and Save as response. Everything the request details show today stays: what did not
    match the rules, which response was chosen and why, and the agent or device that sent it.
  - Traffic has Requests, Server log and Send to app at its top. Clear traffic asks nothing, offers Undo and keeps
    History.
  - History shows every request a person sends from Mockrain, with its source. The engine part is T17.N5.
  - **Done when** W4-AC-1: a request from Requests, one from a route and a draft test are three rows in History with
    their sources. W4-AC-2: after Clear traffic, History still has them. W4-AC-3: 10,000 rows scroll smoothly, and an
    open row stays open while new calls arrive.
  - **Done as** (2026-12-26): the shared parts are in `calls/`: `CallTable` draws only the rows in view, and
    `CallDetail` is the opened row. The engine did not change. Choices where the plan left them open:
    - The log does not say who sent a call, so Source comes from the history, compared as in W3c (`lib/sends.ts`). The
      history is read again a moment after calls arrive, at most every five seconds, so a source can appear a little
      later than its row. On a team server, which keeps no history, such calls say Your app.
    - The app keeps the newest 10,000 calls of the log, or 64 million characters. The engine still sends only its last
      500 again, so after a reload there are at most 500.
    - Clear traffic is kept for each backend while the window lives, so the calls stay away after another place was open.
      After a reload the engine's log shows again. A call that Open in Traffic asks for shows also when it was cleared.
    - The page scrolls, not a box in it. An open row, and what a person reads further down, keep their place on the
      screen while calls arrive. Below 1030 px the response's name is only in the opened row, below 740 px the time too.
    - Served by, the last-hour line, Pause, Export HAR and Open in Requests stay. The four views of the request details
      are one: the headers fold, and what did not match the rules shows at once.
    - Send again in Traffic goes through `POST /try`, which sets only the headers a route's Send can set. The opened row
      names the ones it leaves out. In History it goes through `POST /runner/send` with its environment, so its new row
      has the source Requests, and a draft test gets the response that is active now. Both need the editor role.
    - The engine keeps no headers and no body of a response in the history. History shows them while the log still has
      the call, and says so when it does not. Then there is no Copy response and no Save as response.
    - Open route shows only when a route here has the call's method and path. It opens the route and sends nothing.
    - The list of History beside Requests stays as it was, with the sends of Requests only. W6 rebuilds that place.
    - W4-AC-1, W4-AC-2 and the open row of W4-AC-3 are walked in a real browser by `scripts/calls-walk.mjs`, which
      `design-shots.mjs` runs after its pictures.
- [x] **T17.W5** Simulate, Help, Quick open and Connect.
  - **Simulate** starts with the delay: No delay, 250 ms, 1500 ms, 3000 ms or your own. Then "Check the effect", with
    Open Routes and View Traffic. Then network, faults and test mode, folded until used. A change works at once and
    says so.
  - **Help** is a page: "Show an error in your app", "Test a draft", "Connect your app", the shortcuts of this
    computer, then the guide with its search, the tour and What's new.
  - **Quick open** lists routes first, then places and actions, then the guide. New route is always its last line.
  - **Connect** opens on the address with Copy base URL, then Your app, Devices, Share a link and AI agents.
  - **Done when** W5-AC-1: a delay set here shows in the status bar and in the next call's duration. W5-AC-2: every
    guide page can be found by its title and opens inside Help. W5-AC-3: Quick open finds a route by any part of its
    path and opens it with Enter.
  - Done as (2026-12-26): the three criteria pass. `scripts/route-walk.mjs` walks W5-AC-1 in a real browser: 1500 ms
    chosen in Simulate shows in the status bar, and the next Send takes at least that long. Choices where the plan left
    them open:
    - Simulate has no draft and no save bar. A choice is saved with its click, a typed number with Enter or when the
      person leaves it. Each change is made on the settings as they are at that moment, so it keeps what a teammate
      changed, and Undo takes back only that change. The pill in the header, the status bar and Simulate share
      `simulate/useSimulation.ts`.
    - "Turn everything off" at the top replaces the Simulation switch. Until the person leaves the place it is "Turn on
      again", which brings the same settings back. It no longer turns Slow 3G on when nothing was simulated.
    - A preset such as Slow 3G waits by itself. No delay then writes a delay of 0, which wins over the preset.
    - Hide all tips is in Help and in Settings, and no longer at the foot of Simulate.
    - The session mode is not a simulation. It moved to Settings, Sign-in and OAuth, and its entry in
      `yard/coverage.ts` moved with it.
    - The route form does not say what Simulate does. "Why this response" has the reason of the match only, and
      `mocks/failure.ts` names Simulate when a call times out or is cut off.
    - Help is a page of the window, not of a backend. F1, the bar and the status bar open it. ⇧⌘/ and Learn more still
      open the guide beside the place, so nobody loses their place, and over Connect help stays a dialog.
    - Quick open shows the routes of the backend that places open on, also on the Workspace and in Help. Eight routes
      show before a word is typed, twenty after, and a line says how many more there are. "Send GET /products" comes
      with a typed word only.
    - Connect has no tabs on a team server, because devices, a link and MCP belong to the computer of the backend. AI
      agents turns MCP on and gives the setup of one agent. Tokens, permissions and what agents did stay on Agents.
    - The guide has a new screen, `simulate`, so help in Simulate opens "Test offline and slow networks".
- [x] **T17.W6** Data, Content and Requests in the new look.
  - Data holds Tables, and Users and tokens. Content holds Entries, Content types, Languages and Media. Both use the
    page of the design: title, count, one quiet line, filters, a table, rows that open.
  - Requests uses the tree, the tabs, the address line and the response of Routes, with the same components.
    Collections and Environments are at the top of its tree. At 800 px "Saved requests" is a button with its name, not
    a bare icon, and the section picker fits.
  - **Done when** W6-AC-1: Requests and Routes draw their address line, tabs and response with the same components.
    W6-AC-2: at 800 × 600 every section of the three places can be opened, and its name can be read.
  - **Done as** (2026-12-27): `AddressLine`, `ViewTabs`, `ResponsePanel` and `Tree` of `components/` draw Routes and
    Requests. `scripts/sections-walk.mjs` walks W6-AC-2 in a real browser with 14 tables that have long names, and also
    Open in Requests from Traffic and History, Save as request and Save as response. The engine did not change. Choices
    where the plan left them open:
    - A shared part got additions only: the address line can hold a field to type in, methods in groups and buttons
      after Send, and the tree can hold folders in folders with a page and a menu of their own.
    - Run is in the menu of a folder and on its page. The page also moves requests, so nobody has to drag.
    - The list of the last eight sends beside Requests is gone. The History button at the foot of the tree, and ⌘Y, open
      all sends of Requests. The place History has the sends of every place.
    - Each backend keeps its own open tabs. The names in the browser's storage did not change.
    - App users, content types and languages use `CallTable` of `calls/`. The menu of a user's row stays on the right
      click and on ⇧F10, and has the same actions as the opened row.
    - A record and an entry still open beside their table, and over it in a narrow window. They hold text that is not
      saved, and a row can go while a person writes. The grid of records and the fields of a table stay tables of their
      own, because their cells are edited in place.
    - "Fields and locales" is now two sections. The app says language in place of locale; `backend.json` and the public
      API keep `locale`. The guide has a page for Content, which Help opens there.
- [x] **T17.W7** Workspace, Settings, Agents, Share, What's new and About.
  - **Workspace:** one row per backend with its state, its address and one clear next step: Start, then "Send a sample
    request", then Connect your app. Folder, export, remove and the other rare actions are in the row's menu. Tasks for
    specialists move to the guide.
  - Settings, Agents, Share, What's new and About take the page of the design, 760 px wide where there is only text and
    forms. They keep every function.
  - **Done when** W7-AC-1: from an empty Workspace a person creates a backend, starts it and sees a 200 in three
    clicks after naming it (Playwright). W7-AC-2: the settings that need an admin are read-only for others, as today.
  - Done as (2026-12-27): both criteria pass. `scripts/workspace-walk.mjs` walks W7-AC-1 in a real browser on an empty web
    dashboard: Create backend, Start, Send a sample request, `200 OK`. `settings/readOnly.test.tsx` goes through every
    section of Settings as a viewer and an editor for W7-AC-2. Choices where the plan left them open:
    - A new backend stays in the Workspace with the focus on Start. Before, its routes opened, and the next step was out
      of sight. An opened folder and an import still show the routes, and an import that cannot start waits in the
      Workspace.
    - The next step is one button that changes its name, so the focus stays on it. It goes on to Connect your app only
      after a status of 2xx. Another status or a failed call shows in the row, and the step stays.
    - The sample is the first GET that needs no value, sign-in or key, a list before the others. A backend without one is
      asked for `/__health`, and the row says so. The app remembers on this computer which backends answered.
    - Stop stays in the row, because it is used often. The folder shows in the row only when two backends have one name.
    - A backend that ended by itself says "Stopped by itself" in the Workspace, the header and the bar above its places,
      with Start again and its log. Only the desktop app knows this: the web dashboard does not report it.
    - Get started keeps the five Basics. Testing, Observe and simulate, and Power are in Help, under More to try.
    - In the browser, Export needs a backend that runs, because the engine of the backend makes the file.
    - The Workspace is a list, so it keeps the width of the page. The 760 px are for the other five.
- [x] **T17.W8** The guide and the docs site.
  - Every page uses the new names of places and buttons, in numbered steps, with links that work in the app and on the
    site. A test checks each link and each name of a place or button against the app.
  - The docs site opens with one thing to do that proves it works: start a backend and send one GET, with the answer to
    expect. The list of pages is in the order of the tasks a person has: start, connect an app, show an error, save a
    response, inspect calls, send requests, then the reference.
  - Corrected on the way: `quickstart-web-vite` and `troubleshoot-cors` name a section that does not exist (it is
    Settings, Server and HTTPS, CORS), and `recipe-offline-slow` and `reference-settings-faults` name the old Simulate
    sections.
  - **Done when** W8-AC-1: the link and name tests pass. W8-AC-2: the pictures on the site come from the new app.
  - Done as (2026-12-27):
    - `app/src/guide/names.test.ts` checks the 64 guide pages and the pages of the site. The names come from the source
      of the app (`app/src/test/appNames.ts`): labels, buttons, headings, choices and the commands. In a page, bold is
      only for such a name, so a name without bold is an error too. `docs-site/src/lib/links.test.ts` checks the links
      of the guide, of the site's own pages and of its screens.
    - The test knows that a name is somewhere in the app, not that it is in the place that the page says. The places
      were checked by reading.
    - The app can follow a link from one guide page to another. It could not before.
    - Reference pages are lists, with steps only where there is something to do.
    - The first page makes a backend from the `products` preset and calls `GET /products/1`. A test runs the commands
      with the engine of the repository. `npx mockrain` works for a reader only after the first release (T17.K4).
    - Since 2026-12-28 the page opens with a route whose answer the reader chooses, then three places of the app. The
      three commands are at its end, and it says how to run them before the first release. `answers.test.ts` asks the
      engine for each answer.
    - A page that says what the app cannot do yet says so: the proxy, its recordings and the list of snapshots have no
      screen, and Agents works in the desktop app only.
    - The picture of Agents takes its answers about MCP from a second engine that runs `serve`, as the desktop app does.
  - Found in the app, and left for T17.W9:
    - Old names: the import dialog says "Endpoints", "Endpoints to add", "Endpoints per tag" and "New endpoints"; Last
      response says "Try it"; the texts of the agent profiles say "endpoints" and "logs"; the notice about the network
      says "Settings › Server" (it is Server and HTTPS); a hint in the route form says "Data, Users" (it is Users and
      tokens); Get started says "Create or open a project".
    - The undo dialog of Agents sends people to Snapshots, which is not in the app.
    - In the browser dashboard Agents says "MCP was turned off when this backend started". It is never on there.
    - The example of a route with one row for each person shows the owner field, and the real response leaves it out.
    - The engine still answers an unknown address with "No endpoint for GET …".
- [x] **T17.W9** The final look at everything.
  - Every screen at 1280, 1180 and 800 px in both tones, beside the design file, and every state: empty, loading,
    failed, read-only, long names, Arabic and German text. What differs without a reason is fixed.
  - The main flows by keyboard only, and with a screen reader's tree. The owner's UX review of 2026-12-23 is checked
    point by point.
  - New baselines from CI, and the comparison is on again. This closes the design checks still open in M5, M7, M13 and
    M19, and the second look at the built app in D5.
  - Done as (2026-12-28), in two pull requests: 47 has every fix and the new pictures and walks, and the one after it
    has the baselines.
    - 390 baselines come from CI run 52153515837, and the comparison is on again.
    - The same commit twice passes: in runs 52181583350 and 52181581898 all 390 pictures match. The largest difference
      is 0.0022 % of a picture, and the limit is 0.1 %.
    - A changed screen makes the check fail: the branch `ws17/w9-check-must-fail` moved `--md-s5` from 10 to 11 pixels,
      and run 52181696200 failed: 333 of 390 pictures differed. The branch was removed, not merged.
    - [`reviews/2026-12-27-final-look.md`](reviews/2026-12-27-final-look.md) lists what was fixed, what still differs
      from the design file with its reason, the states, the keyboard, M5 to M21 point by point, and WebKit.
    - The list that T17.W8 left is done. So are the empty space in Connect, the quick Send in Routes, the title that
      a guide page showed twice, and the 404 text of the engine. A route has Open in Requests, in Params.
    - Found on the way: since 2026-12-13 the dashboard of a team server did not know that it was on one. A viewer saw
      the buttons that change something. `team-walk.mjs` signs in as a viewer in a real browser with each check.
    - The design check has three new places (New backend, Agents with MCP on, and a place that could not be read), the
      main flows by keyboard only, and every stop of Tab at 800 × 600.
    - The names of the wire stay: `scenario` in the header, in `backend.json` and in the tools for agents.
- [x] **T17.W10** A second look after the first beta, at the app and at the docs site (owner, 2026-12-28).
  - The look stays the one of the design file. [`reviews/2026-12-28-ui-review.md`](reviews/2026-12-28-ui-review.md) lists
    what changed, why, and what stays open.
  - Signs in buttons come from `ui/Glyph.tsx`. A test refuses a typed character such as × or ⋮ as a sign.

### Phase N: everything a mobile app asks for (`ws17/n-<slug>`, 2026-12-25)

The first app that will take Mockrain from npm is the React Native template this app came from. The owner decided that
Mockrain replaces its fake backend only; its real server with a portal stays. So Mockrain must answer every request the
template sends, also the ones it is about to get: notifications, messages to support, a profile photo, editing and
deleting items, setting a new password and closing an account. Today two of them are answers written by hand that
change nothing.

Everything here is a general ability that any app can use. Nothing in the engine, the app or the guide names the
template.

**Contracts.** The names may change when the work shows a better one; ADR-024 records what was built.

| Ability | What it does |
| --- | --- |
| auth action `resetPassword` | `{email, code, password}`: with the right code it sets the password and ends every session; `{success: false}` for a wrong or used code. It never says whether the email is known |
| auth action `deleteMe` | `{password}`: removes the account with its sessions, its photo and the rows it owns; a wrong password is a validation error on `body.password` |
| auth action `photo` | `PUT {data}` with a base64 picture, or `null` to remove it: stores it as media and answers the user with the new `image` address |
| auth action `logout` | also works for whoever holds the refresh token, without an access token |
| crud list shape `cursor` | `{<table>: [...], next}` with `limit` and `before`; `next` is the `before` of the following page, or `null`. New and deleted rows never make a page skip or repeat a row |
| crud action `values` | the different values of one field, sorted, as a list |
| crud action `count` | how many rows match, under a name you choose, for example `{"unread": 3}` |
| crud action `updateAll` | changes every row that matches |
| `partial` on a crud update | a `PUT` that changes only the fields it gets. Today a `PUT` with only a price empties every other field, which stays the default |
| crud `update` by `POST` | for routes such as `POST /notifications/:id/read`, which refuse to load today |
| `where` and `set` on a crud route | fixed filters, and fixed values that a write always gets, for example `set: {"read": true}`. With `set` the request needs no body |
| `single` on a crud route | one row per signed-in user, for settings, answered without its `id`: reading gives the defaults until something is saved |
| `reply` on a crud route | `row` (as today) or `success`, which answers `{"success": true}` |
| `invalidStatus` on the backend | the status for a request that breaks the rules. Without it, as today: 400, and 409 for a taken value. With 422: 422 for both |

**Order:** N1, N2, N3, N4, N5, N6 run beside phase W, because they stay inside `engine/`. N7 changes the route form, so it
starts after W3c. N8 is last.

- [x] **T17.N1** The list of needs, and a test that holds it.
  - `mobile-app-contract.md` beside this file: each request with its method, path, who may send it, the good answer and
    every bad one, what Mockrain says today, and the task that closes the gap. Its sources are the template's
    `backend/backend.json`, the contract of its server and the contract table of its spec for everyday features.
  - `engine/test/fixtures/mobile-app/` is a backend that answers all of them, and `mobile-app-contract.test.ts` sends
    each one over HTTP. Rows that are not possible yet are `it.todo` with the task's name.
  - **Done when** the test has one case for each good and bad answer in the list, and a second test fails when the list
    and the cases differ.
  - Done as (2026-12-25): [Mobile app contract](mobile-app-contract.md) pairs each client response with an HTTP case or a named task. Server rules win, so product writes require sign-in. Local examples without client calls stay separate.
- [x] **T17.N2** The right status.
  - Inside Jest a taken username answers 500. Jest gives test files their own globals, so `error instanceof Error` in
    `uniqueViolation` (`engine/src/store.ts`) is false for an error made by Node. Look for the same check elsewhere.
  - `invalidStatus` for the backend, in the settings, the OpenAPI export and the guide.
  - **Done when** N2-AC-1: the test kit's Jest run gets 409 with `body.username` for a taken name. N2-AC-2: a backend
    with 422 answers it for every kind of route, also for a taken value, and nothing changes without the setting.
  - Done as (2026-12-25): `invalidStatus` accepts 400 or 422 for field errors, including taken values. Omit it for 400 and 409. This keeps login and protocol failures separate so clients can tell them apart. The settings API keeps an omitted value for older clients and resets it on null. OpenAPI and the guide show the setting. SQLite checks use the error code across Jest globals for accounts, collections and content.
- [x] **T17.N3** Account actions: `resetPassword`, `deleteMe`, `photo`, and `logout` by refresh token.
  - A code can be checked with `otpVerify` first and used by `resetPassword` after. Five wrong tries end it. Asking
    for a code again starts over. In test mode the code stays the fixed one.
  - **Done when** N3-AC-1: after `resetPassword` the old password and the old sessions fail and the new password works.
    N3-AC-2: after `deleteMe` nothing of the person is left in the database or the media folder. N3-AC-3: a photo can
    be set, seen by its address, replaced (the old file is gone) and removed; a file that is not a picture and one
    over the limit are refused.
  - Done as (2026-12-25): Reuse `updateMe` for password changes. A reset route enables ten-minute codes with five shared tries. Public logout accepts either token so a mobile app can sign out after access expires. Bearer-only logout keeps its old rules. Set `auth.loginFailureStatus` to 401 separately from field errors. Photos use the first public download route and a stored file id so a profile URL cannot delete another user's file.
- [x] **T17.N4** Row actions: `cursor`, `values`, `count`, `updateAll`, `partial`, `where`, `set`, `single`, `reply`, and
  `update` by `POST`.
  - They respect `ownerField`, hidden fields, events and webhooks as the existing actions do, and the schema refuses
    combinations without a meaning, with a message that says what to change.
  - **Done when** N4-AC-1: a list of notifications can be read to its end while rows arrive and disappear, without a
    repeated or missing row. N4-AC-2: one user can never read or change another user's row with any of them.
    N4-AC-3: all rows of `mobile-app-contract.test.ts` pass and none is `todo`.
  - Done as (2026-12-25): The names of the contract stay, with `field` for `values` and `countName` for `count`. A cursor is a row id, because ids only grow and are never used twice. So a cursor list has one order, newest first, refuses `sort`, `skip` and page numbers, and takes a `limit` from 1 to 100, as the server does. `updateAll` responds `{"updated": n}`, or `success`, and refuses an empty change. An `update` by POST is always partial, because a route such as `/:id/read` must not empty the row. With `set` and no body a PUT is partial too. `set` wins over the request and refuses the owner field and a `unique` field. `single` works on `get` and `update`, needs a default for each required field, and saves in one transaction. Removing a field that a route's `where`, `set` or `field` names is refused, because the route would then reach other rows. An id that is no number follows `invalidStatus`, and stays 404 without it. Every setting is optional, and `crud-compat.test.ts` holds the responses of an older file.
- [x] **T17.N5** The history of sent requests knows where they came from.
  - The engine saves a request sent from a route and a draft test too, not only those of Requests. Each entry has its
    source (`request`, `route`, `draft`) and the name of the response it got. Old history files stay readable. The
    history can be cleared, and one entry removed, without touching Traffic.
  - **Done when** N5-AC-1: the three ways of sending make three entries with their sources, over the admin API.
    N5-AC-2: a history file from before opens, and its entries count as `request`.
  - Done as (2026-12-25): `POST /try` is the send from a route over the admin API, and the web dashboard uses the same code. The desktop app sends to the public port itself. The engine keeps its draft tests, because only the app has a draft's token, but a plain send from a route looks like any other call there. So the desktop's `try_it` has to call `POST /try` before W4-AC-1 can pass on the desktop. The newest 200 of each source stay, so that many sends from routes never push out those of Requests, and at most 4 MB together, oldest dropped first. Every entry has an id, also two in the same millisecond. An entry of a route never holds a token: the one of an app user becomes `{{$appUser:name}}`, so sending it again works. A source from a newer version is listed as `other` and stays in the file. A damaged file counts as empty and never stops a send. `POST /drafts` takes an optional `name` for the history; without one, a draft equal to a saved response has the name of that one. Requests asks for `source=request` when it lists and when it clears, so it never clears what it does not show.
- [x] **T17.N6** Ready for npm, without publishing.
  - From a clean checkout the package is packed and installed in an empty folder; `mockrain create`, `serve`,
    `web`, `types` and `mcp` run, `mockrain/test` works in Jest and in Vitest, the types resolve, and it holds nothing that
    is not needed. CI does this on every pull request that changes the engine.
  - **Done when** the CI job is green, and its log lists the files and the size of the package. Publishing, the version
    and the tag stay the owner's decision.
  - Done as (2026-12-25): `yarn workspace mockrain check:package` packs the last commit, installs the file with npm in two
    empty folders and uses it there: `create`, `serve`, `web`, `types`, `mcp`, the test kit in Jest and in Vitest, and the
    types with `bundler` and `node16`. It takes about 45 seconds and never publishes. The workflow "npm package" runs it.
    What may be in the package is a list in `engine/scripts/package-rules.ts`: a new kind of file fails until it has a line
    there. Today it is 2.53 MB packed and 9.26 MB unpacked, 87 files; the limits are 2.75 and 10 MB. Choices: Yarn packs,
    because npm does not use `publishConfig.exports` and its package would point at source files that are not in it, so
    the owner publishes the file that the check writes with `--out`. The LICENSE was missing and is now in the package. Two
    thirds of the size is the dashboard's code editor, and it stays: `mockrain web` needs it.
    The type check reads library files too, with `lib` `dom`, because the types of the MCP SDK name `HeadersInit`: a project
    without `dom` needs `skipLibCheck: true`, as most have.
- [x] **T17.N7** The same abilities in the app and in the docs.
  - The route form offers them in plain words, with a preview of the answer. The request rules, Try it's example, the
    OpenAPI export, the TypeScript types, the MCP tools and the coverage of `yarn admin-api:check` know them.
  - The Mobile app preset uses them: notifications with enough rows for a second page, unread count, settings, messages
    to support, help articles in English and Arabic, photo, editing, deleting, sorting and categories of products.
  - Guide pages with an example that can be copied for each: notifications, one settings row per person, a new password
    with a code, deleting an account, a profile photo.
  - **Done when** N7-AC-1: each ability can be made in the app without opening `backend.json`. N7-AC-2: a new backend
    from the preset passes `mobile-app-contract.test.ts` too.
  - Done as (2026-12-25, descriptions, request rules and MCP; the route form is open):
    `mobile-app-export.test.ts` calls every route of the fixture, good and wrong, and holds each request and reply
    against the export with closed schemas, and against the generated types with `tsc`. It found hidden fields, the owner,
    `dir`, `sortBy`, profile fields and some statuses wrong, so the export of older files changes too, and only the export.
    "Request rules" is read as: a wrong body names each field in plain words. Table and account routes check their own
    body, so they get no `request` setting of their own. The engine makes examples for account routes; the app makes those
    of table routes from the table. The example of `updateMe` is a password change when its path has "password" in it. An
    agent could not make a table, so four MCP tools are new, and a dry run now checks the route against its table.
    `yarn admin-api:check` compares one file, so the abilities are now types in that file, and `tsc` fails when the schema
    has one that the file lacks.
  - Done as (2026-12-25, preset and guide pages; the route form with N7-AC-1 is open): N7-AC-2 passes, because
    `mobile-app-contract.test.ts` and `mobile-app-export.test.ts` run on the fixture and on the preset with the rows of the
    fixture. The contract won over the old preset: a wrong sign-in is 401, a wrong field 422, writes to products need a
    sign-in, `title` is required, `thumbnail` is empty by default, and `POST /users/add` stores the user in place of an
    echo with id 209. The demo account and the 100 products stay, because the template's tests use them. 36
    notifications, because the usual page is 30. Each guide page has an example, and `guide-recipes.test.ts` runs the JSON
    of the pages. The routes on the Profile photo page had no `id` and could not be copied, so they have one now.
  - Done as (2026-12-26, the route form, with T17.W3c): N7-AC-1 passes. New route and Settings offer every ability in
    plain words, with an example of the response beside them: a list that loads page by page, the different values of a
    field, a count, updating every matching record, one row for each person, filters, fixed values, "success" in place of
    the record, a new password with a code, closing the account and the photo. `RouteForm.test.tsx` makes each one and
    checks the example and what is saved. The table itself is made in Data.
- [x] **T17.N8** Proof with the template (made in the template's repository).
  - Its backend uses these abilities in place of the answers written by hand, with the package from N6, and its test
    suites pass. What had to be worked around there comes back here as a fix.
  - Done as (2026-12-28): the new password, closing the account and the message to support are no answers written by hand
    any more, and all its tests and its flows on two phones pass. It uses `loginFailureStatus` 401 and no `invalidStatus`,
    because its server has 400 for a wrong field and 422 for a taken value, and one setting cannot be both. Two things came
    back: two commands on one new folder could stop with "database is locked" (fixed), and a `pattern` in the rules of a
    request was dropped without a word. It stays unchecked for safety, and the schema and the guide say so now.

### Phase K: production readiness (`ws17/k-release`)
- [x] **T17.K0** **Final-name gate (owner decision).** Before the first public release the owner picks the real name and confirms the domain and the trademark check. Then the frozen layer is renamed once, with migration: the bundle identifier (copy the old registry), the data folder, the `MOCKRAIN_*` variables (read both prefixes, warn on the old one), the headers (accept both), the cookies and `mkr_` keys (keep old keys valid), the preset id and test-kit exports (keep aliases). The HKDF label and snapshot kind stay as they are.
  - Done as (2026-12-19, the owner asked to remove every old name because the app stands alone): the name is
    Mockrain, and every old name was replaced once, without migration, because nothing was released: the npm
    packages are `mockrain` and `mockrain-app`, the bundle identifier `dev.mockrain.app`, the data folder
    `~/.mockrain`, `MOCKRAIN_*` variables, `x-mockrain-*` headers, `mockrain_*` cookies, `mkr_` keys, the
    `mobile-app` preset id, `setupMockrainBackend` from `mockrain/test`, and the HKDF label and snapshot kind
    (`mockrain/{purpose}/v1`, `mockrain-test-snapshot`). Old aliases are not kept. Domain and trademark checks are still
    the owner's before a public release.
- [ ] **T17.K1** Auto-update with the Tauri updater: signed updates, a release channel, and an "Update available, restart to install" notice.
- [x] **T17.K2** Unsigned cross-platform release (amendment 64): one build job per OS, `.dmg` for macOS, `.msi`/NSIS for Windows, `.AppImage` and `.deb` for Linux, and a documented first-launch step per OS for unsigned builds (Gatekeeper and SmartScreen). A crash and error report that the user sends with one click (opt-in, no automatic telemetry). Paid signing and notarization are deferred until after 1.0, and that decision goes in an ADR.
  - Done as (2026-12-26): `release-builds.yml` builds on one computer per system, by hand, for a version tag, and in a
    pull request that changes packaging (Linux and Windows there; the label "all systems" adds both Macs). A tag makes a
    draft release only. Two `.dmg` files and not a universal one, because the engine is a Node program that can only be
    built on its own processor. NSIS and no `.msi`: it needs no administrator, and one file leaves nothing to choose.
    Linux is built on Ubuntu 22.04, the oldest with the web view the app needs. `check-installer.mjs` opens each package,
    compares the version, checks the processor of both programs, runs the engine from inside it through `smoke-sea.ts`,
    and in CI starts the app and sees that it stays open. The engine has no `--version`, so its health answer is the proof.
  - The Mac app has an ad-hoc seal, because macOS calls an unsealed download damaged and offers no way to open it.
    [ADR-025](../../adr/025-unsigned-releases.md) has the signing decision, `guide/install.md` the first start.
  - Windows and Linux: `sys.rs` holds what differs (home folder, paths, opening a folder or a page, console windows, the
    variables of an AppImage). The engine and what it started end with the app. Closing the window minimizes it on Linux,
    where GNOME shows no tray. A second start shows the first window (`instance.rs`), because only macOS does that alone.
  - The report (`app/src/report/`, `report.rs`, `guide/report-a-problem.md`): the window, an engine that ran and stopped,
    and an app that crashed or did not close. The Rust side gives facts only; the text is cleaned in TypeScript, where it
    has tests with values that look real. Log lines pass only their time, level, message and error stack. A run that ended
    with the computer or with an update is no crash; on Windows only the version is compared, because there is no name for
    a start of the computer to read. The address of a new issue is cut to 2,000 characters on Windows and 6,000 elsewhere.
  - Not proven: the first start on a computer that shows the warnings (the steps come from the systems' own pages), how
    the window looks on Windows and Linux, and the draft release on a real tag.
- [x] **T17.K3** Performance budgets (cold start, 10k log rows, 1 MB responses), an accessibility audit, and a full end-to-end flow with the WebDriver/Playwright setup the app already uses.
  - Done as (2026-12-28), in two pull requests: the budgets with the end-to-end flow, then the accessibility audit.
  - `app/scripts/budgets.mjs` measures and `budget-rules.mjs` has the budgets. It runs the engine as npm ships it and the
    web dashboard in Chromium, takes each time by the clock of the page, and compares the median of several runs. Times
    have much room, because a CI machine is slow and busy. What counts work (rows, characters, kB) has little. The CI job
    "Performance budgets" has a machine of its own. "Slow" below is a page with a processor four times slower.

    | What | Measured | Slow | Budget |
    | --- | --- | --- | --- |
    | The engine starts, until its first good health answer | 309 ms | | 2,000 ms |
    | The dashboard opens, until a route can be sent | 103 ms | 364 ms | 1,500 ms |
    | What the dashboard loads until then | 1,093 kB | | 1,300 kB |
    | The engine answers with 1 MB of JSON | 15 ms | | 150 ms |
    | Last response shows JSON of almost 1 MB, in colours | 89 ms | 254 ms | 1,500 ms |
    | Longest stop of the window meanwhile | under 50 ms | 159 ms | 500 ms |
    | Last response shows the start of a larger body | 54 ms | 85 ms | 1,000 ms |
    | Traffic opens with the last 500 calls | 150 ms | 187 ms | 1,000 ms |
    | Longest stop while 10,000 calls arrive | under 50 ms | 64 ms | 500 ms |
    | Rows drawn while 10,000 are scrolled through | 56 | 56 | 60 |
    | A filter goes through 10,000 calls | 17 ms | 39 ms | 500 ms |
    | Longest stop while scrolling, filtering, or 100 more calls arrive | under 50 ms | under 50 ms | 200 ms |

  - 10,000 rows happen in one way only: Traffic stays open while that many calls arrive. The engine keeps its last 500 and
    a page that opens gets those, so after a reload, or after another place was open, there are at most 500. The check
    sends the 10,000 calls while Traffic is open.
  - Traffic never has a body of 1 MB: the engine cuts each body in its log at 32,768 characters. So the check holds how
    much text Traffic draws, and Last response is the place that shows the whole megabyte.
  - Found by measuring, and fixed: the dashboard waited 300 ms for nothing (it was 416 ms, now 103 ms); a route could not
    answer with 1 MB of JSON; and a backend stopped when large calls came faster than an open window could read them. A
    window that is too slow connects again and can miss calls then, because the engine keeps only 500.
  - Loading the places ahead also showed an old fault: `entries.css`, which only Content loads, styled the table of Data
    too. So a long table ran out of the window until Content was opened once. What both use is in `content.css` now, and a
    test keeps it there (K3-AC-9).
  - The check was seen to fail: with 2,000 spare rows in the table it drew 4,028 rows and ended with an error.
  - `app/scripts/flow-walk.mjs` is the end-to-end flow (K3-AC-6), and the design check runs it. It makes a backend, adds a
    route, sends it, makes it fail, sees the call in Traffic, signs in as `sam`, places an order, exports, stops, ends the
    whole program and starts it again. The routes, the data, the people and History come back. Traffic starts empty,
    because it is in memory. The active response goes back to Normal, for the same reason; the guide says so now.
  - Not proven: the desktop window. macOS has no WebDriver for its web view, so the flow runs in the web dashboard, which
    shows the same pages.
  - The audit is `app/scripts/access-audit.mjs`, run with `design-shots.mjs --audit`. `axe-core` would be a new dependency,
    so the checks are our own. What was found, fixed and left is in `reviews/2026-12-28-accessibility-audit.md`. It is run
    by hand and not in CI. No screen reader was used: that needs a person.
- [x] **T17.K4** Release notes and the "What's new" content for 1.0. The user guide itself is phase J.
  - Done as (2026-12-28): the changelog says what a person can do, in groups, still under "Unreleased". It does not list
    the faults that were fixed on the way, because nobody had a release with them; git has them. What changed for people
    with an early build has a part of its own.
  - "What's new" has one release, 1.0, with eight items and four pictures in both tones. It replaces "Studio 2", which was
    never released. It has no date: the owner sets it. `guide-shots.mjs` takes the pictures from the app, and tests hold
    that each name in the text is on the screen and that no picture is missing or left over.
  - The pictures add 0.4 MB to the npm package, so its limit went up.
  - `docs/release-checklist.md` has the day of the release, in order. The commands that set the version and make the notes
    were tried on a copy. Those that tag, publish or change GitHub were not run.
  - An AI agent always saw version 0.0.0 of the MCP server, because the number was written by hand. It is the one of the
    package now.
- [ ] **T17.K5** The Mac app opens without a warning (owner, 2026-12-28). The release build signs it and Apple checks it, see
  [ADR-026](../../adr/026-signed-mac-app.md).
  - K5-AC-1: with the five secrets in the environment `release`, a release build ends only when the app and the `.dmg` are signed and checked by Apple.
  - K5-AC-2: without them it builds as before, in the same strict mode, and says that macOS will warn.
  - Open: the owner's Apple Developer account and its secrets, then the first signed release and the texts that name the warning.

### Phase L: prepare the repository move (`ws17/l-extract`)
- [x] **T17.L1** Make `apps/local-backend` self-contained: its own lint, tsconfig and prettier configs (copied or published), its own CI workflow, a README, a LICENSE, CONTRIBUTING, and a changelog.
  - Done as (2026-12-22): this repository has its own configs, workflows, README, LICENSE, CONTRIBUTING and changelog.
- [x] **T17.L2** Move dry run: `git subtree split` (or `filter-repo`) into a scratch repo, then build, test and package it there. Record the steps.
  - Done as (2026-12-22): the move itself is made, with the history, so there is nothing left to try out.
- [ ] **T17.L3** After the owner creates the new repo and runs the move, this monorepo consumes Mockrain from npm: the template's backend scripts and test kit come from `mockrain` and `@mockrain/testing`. Remove the in-repo copy.

## Phase A: design selection (`ws17/a-design`), done
- [x] **T17.A1** Round 1 (rejected): Workbench, Console, Inspector.
- [x] **T17.A2** Open-source feature survey and recommendations, in `research.md`.
- [x] **T17.A1b** Rounds 2 and 3: the Postman-familiar Familiar, Studio and Hub, in `designs/`, refined with selection actions, Devices, the framework-agnostic setup and the slate palette.
- [x] **T17.A3** The owner accepts any of the three. Claude chose Studio. The name is Mockrain. The share-links feature was added. The phases above are planned.
- [x] **T17.A5** Round 4, Signal (`designs/4-signal.html`, 2026-12-01). After an unslop review of the built Studio shell, the owner asked for a simpler, distinct design that feels like a native Mac app. Signal draws all features on 84 screens with stable IDs and a Coverage table. The owner approved it with the Harbor palette (amendment 63).
- [x] **T17.A4** (owner 2026-11-24) Add a detailed in-app guide and discoverability plan: phase J and the guide-kit product rule.


## Phase X: generated images and documents (`ws17/x-<slug>`, 2026-12-27)

The owner asked: "add option to generate random images and back it in response if response need to return image with
configurations for image and if need specific info in it, also same for documents with different sizes."

A response can be a **file that Mockrain makes**: an image or a document, with the format, the size, the look and the
words that the person chooses, also with values from the request. No file is stored, no other site is called and there is
no new dependency. This phase may change the engine and regenerate `app/src/api/admin-api.gen.ts`, as phase N may.

**The field.** The success response of a fixed route (`static`) and every scenario, of any kind of route, take `file` in
place of `body`:

```json
{ "id": "avatar", "type": "static", "method": "GET", "path": "/people/:id/photo",
  "file": { "format": "png", "width": 256, "height": 256, "style": "initials", "text": "{{query.name}}" } }
```

| Field | For | What it is |
| --- | --- | --- |
| `format` | all | `png`, `jpeg`, `svg`, or `pdf`, `docx`, `csv`, `txt`. Never a placeholder. |
| `width`, `height` | images | Pixels. 800 × 600, or 256 × 256 for initials. |
| `style` | images | `plain`, `gradient`, `pattern` or `initials`. Left out: one of the first three. |
| `colors`, `textColor` | images | One or two colours for the picture, and one for the words, as `#rrggbb`. |
| `text` | all | What is written in it, with line breaks and placeholders. In an image, left out: its size. Empty: nothing. |
| `pages`, `rows` | documents | The number of pages (`pdf`, `docx`, `txt`) or of rows (`csv`). |
| `paper`, `sideways`, `title` | documents | `a4` or `letter`, upright or sideways, and the title. The rest is made-up text. |
| `bytes` | all | The exact length of the file. |
| `random` | all | `same` (default) or `each-request`. |
| `name`, `download` | all | The file name, and whether a browser saves it in place of showing it. |

**Decisions**
- `file` and `body` together are an error in the schema, on the scenario and on the route themselves, so a draft and the
  MCP tools get the same message. So is `file` with a status that has no content (1xx, 204, 205, 304).
- The wrapper never wraps a file. `responseTemplates` and the answer of a capture route (`inbox`) stay JSON; a scenario of
  a capture route may be a file.
- **The same address gives the same file.** What is left out (style, colours, made-up words, `{{fake.*}}`, `{{uuid}}`,
  `{{random.int}}`) comes from a seed made of the route, the path and the query. `each-request` takes the random values of
  the request, which test mode repeats as it does everywhere else.
- **Values from a request are not trusted.** Only `width`, `height`, `pages`, `rows` and `bytes` may be a placeholder, and
  only a whole one. What is not a number counts as left out; a number is moved into the limits. A number written in the
  definition that is outside them is an error in the schema. A name always ends in the ending of its format.
- **Limits** are constants in `engine/src/files/limits.ts` and are in the guide: 8,000 pixels a side, 12 million pixels,
  500 characters of text in an image, 500 pages, 100,000 rows, 500 MB. A picture that has too many pixels because of the
  request gets smaller and keeps its shape.
- **An exact size** is reached with parts that readers skip: a private chunk in PNG, comments in JPEG, white space after an
  SVG, comments in PDF, an extra file in DOCX, more text in TXT and more rows in CSV. A large file is a list of small blocks that are sent again and
  again, so 500 MB need no more memory than 1 MB. A size below the smallest real file is a 422 that names the smallest.
- **Load:** pictures are drawn a few rows at a time and other requests get their turn between them. Two are made at once,
  up to 100 wait, and the next one gets a 503 with `Retry-After`. A picture that was made stays in a cache of 32 MB.
- **Letters:** the PNG and JPEG writer has a bitmap font of our own: Latin letters with the accents of German, French and
  Spanish, digits and the usual signs. It cannot draw Arabic, and neither can the built-in fonts of PDF. Nothing wrong or
  empty is printed: fixed text with such a letter is an error in the schema, and text from a request gives a 422 that
  names the letter. Both say to use `svg` or `docx`, where the reader's own fonts draw it.
- WebP is left out: it needs a real encoder.
- **Opening or saving:** PNG and JPEG open in the page, SVG is always saved, by the rules of `isInlineType`. `download`
  true saves the others too. An `<img>` shows an SVG in both cases. `Content-Type`, `Content-Length`, `ETag` and
  `Content-Disposition` come from the file and win over the headers of the route. The other headers stay.
- One byte range is answered, as for stored files, on a 200. A file that is new for each request has no ranges, because
  its parts would not fit together.
- **A link inside JSON:** `{{fake.image 400 300 png 'Red shoes'}}`: the size, then the format, then the words, in quotes
  or as a path such as `params.id`. `{{fake.image}}` and `{{fake.image 400 300}}` stay exactly as they were.
  `{{fake.document}}` does the same for documents. Both give an address beside `/__placeholder/`.

- [x] **T17.X1** The engine, in two pull requests: the shared parts with images, then documents.
  - Guide: one page about files in a response, one reference page with every field and limit, and the recipe "Test a
    download with a large file". Pictures of the screens come with X2.
  - **Done when**
    - X1-AC-1: a fixed route and a scenario answer with a file. `file` with `body` is refused with a clear message in
      `backend.json`, the admin API, a draft and the MCP tools. The wrapper leaves a file alone.
    - X1-AC-2: PNG, JPEG and SVG have the size, style, colours and words that were asked, and other programs open them.
    - X1-AC-3: PDF, DOCX, CSV and TXT have the pages or rows, paper, title and words that were asked, and other programs
      open them.
    - X1-AC-4: `bytes` gives a file of exactly that length that still opens, in every format, and memory does not grow
      with it. A size that is too small says what the smallest is.
    - X1-AC-5: the same address gives the same bytes, also after a restart. `each-request` gives new ones, and test mode
      repeats them.
    - X1-AC-6: values from a request cannot leave the limits, choose a format, or break out of the text of an SVG, a PDF,
      a DOCX or a header. Other requests are answered while many large pictures are made.
    - X1-AC-7: letters that the format cannot draw are an error that names them. Arabic works in SVG and DOCX.
    - X1-AC-8: `Content-Type`, `Content-Length`, `ETag`, `Content-Disposition`, 304, one range, `HEAD`, slow download,
      delay and faults work. A dropped connection stops in the middle of the file.
    - X1-AC-9: the old address of `{{fake.image}}` and what it shows are the same. The new forms open.
    - X1-AC-10: the log, OpenAPI, `/__docs`, types, the Postman export, snapshots and a copied backend know files.
    - X1-AC-11: the examples of the guide run in a test.
  - **Images done as (2026-12-27).** The first pull request has the shared parts and images: X1-AC-1, 2, 4 to 11, without
    what they say about documents. X1-AC-3, `{{fake.document}}` and the invoice of the demo shop come with the second. What
    differs from the plan:
    - A number from a request that is too large becomes the limit, as planned, and a text from a request that is too long
      is cut at 500 characters. Both are silent, because a phone sends its real screen size.
    - Colour in a JPEG keeps its full size, so coloured words stay clean. A file is a little larger for it.
    - The words of an SVG use the fonts of the reader, so their width differs a little from PNG and JPEG.
    - The demo shop got `GET /products/:id/image`. The Mobile app preset did not change, because the design pictures of
      W9 are taken from it.
    - `fake.image` with Arabic words and `png` gives an address that responds 422, because the words are only known then.
    - Two errors that could stop a backend were found and mended: a header that cannot be sent on a connection that should
      drop, and a request for `//`.
  - **Done as (2026-12-27).** The second pull request has the documents, on top of the first. What differs from the plan:
    - An exact length of a PDF is reached with comments between its table and its end, not with an unused object: the table
      then stays the same for every length.
    - `rows` and `bytes` together are refused, and so is a field that the format does not have.
    - A browser always saves a document, by the rules of `isInlineType`. `download` changes only PNG and JPEG.
    - Without `pages`, a document is as long as its `text`. With `pages`, made-up text fills the rest, and text that is too
      long ends with "…".
    - The `text` of a table has the columns in its first line and the rows of the person below. They come first, and made-up
      rows fill up `rows` or `bytes`. A row with too many values, or more than 50 columns, is an error. The table is cut
      into cells before a request fills them, so a value with a comma or a line break stays one cell.
    - A table with `rows` has at most 32 MB, because its rows are all different and are in memory. More is a 422.
    - A cell of a CSV that a table program would run as a formula starts with an apostrophe.
    - The Mobile app preset did not change here either. The invoice is in the demo shop: `GET /orders/:id/invoice`.
- [x] **T17.X2** The screens (after W9).
  - Mock response gets a choice for what is sent: JSON, an image or a document, with the fields of the reference page, a
    preview, and the size of the file. Test draft and Send show the picture, and a document with its name, type and size.
  - The list of made-up values in the app gets `{{fake.document}}`, which the engine has since X1.
  - Everything can be set without opening `backend.json`, and what a person wrote there is kept.
  - The guide pages get the steps in the app. The recipe gets its picture, and its name leaves the list of pictures that
    are still to come in `docs-site/src/lib/guide-shots.test.ts`.
  - **Done when** X2-AC-1: an image and a document can be made, changed and sent from the app. X2-AC-2: a wrong value says
    what is wrong beside its field. X2-AC-3: everything works with the keyboard, in both tones, at 800 × 600.
  - **Done as (2026-12-28).** "What it sends" stands beside the response in Mock response, for Normal of a fixed route and
    for every other response. What differs from the plan:
    - The engine changed too. Send in the app got a file as damaged text, and an error for more than 16 MB. Now `POST /try`
      answers with the name and the size of the file, and with its bytes for an image of up to 8 MB. A larger image says that
      it is too large to show.
    - The preview has its own admin route, `POST /files/preview`. It makes the file that the same call would get, and leaves
      no trace in Traffic, History or the audit of a team. Its problems show beside their fields.
    - What only the backend can tell, such as a letter that PNG does not have, shows beside the field and does not stop Save.
    - A file has no "Save as response…" in the last response, because a saved response keeps JSON.
    - The keyboard walk of the design check chooses, corrects and tests an image at 800 × 600.
