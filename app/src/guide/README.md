# Guide kit

The guide follows the app tone. Use the [shared styles](../design/README.md) for buttons, panels and focus rings.

The Guide panel is the app's contextual guide (A6, T17.J1). It opens beside the
place with Help for this screen (⇧⌘/ on macOS, Ctrl+Shift+/ on Windows and Linux) or any Learn more link,
never over it. Help in the bar, the status bar and F1 open the Help page (`HelpScreen`, T17.W5) instead. It shows the page for the current screen
and follows the user as they move; a page they pick stays until they leave that
screen. Esc closes it and gives focus back to whatever opened it. Inside the
Connect sheet, help stays a dialog (`HelpSheet`) so Escape returns to Connect.
Both use `GuideContent`. It uses local Markdown and works
without a docs site. `index.ts` eagerly imports `guide/*.md`
as raw text in Vite. No network request or Markdown dependency is needed.

## Add a page

Create a Markdown file in `guide/`. Its filename without `.md`
is its page id. Keep ids unique and stable. Start with this front matter:

```md
---
title: Routes
summary: The addresses your app calls, and what each one sends back.
screen: [endpoints]
keywords: [route, api, path, response]
level: basics
questions: [How do I add a route?]
---
```

- `title`: sentence case, also shown in search results.
- `summary`: one plain sentence that makes sense without opening the page.
- `screen`: one or more of `home`, `endpoints` (Routes), `data`, `content`, `requests`, `traffic`, `simulate`,
  `settings`, `connect`.
- `keywords`: related terms used by search and the Related list.
- `level`: `basics`, `testing`, `observe` or `advanced`.
- `questions` (optional): "How do I…" questions this page answers. Search and the
  palette match them and show the question in place of the title. A question
  cannot contain a comma, because list values are comma-separated.

Any other field fails loading, so a typo cannot hide a page's metadata.

The built-in parser supports single-line strings and inline comma-separated lists,
including simple quoted values and trailing comments. It is deliberately not a
full YAML parser. Missing fields, repeated fields, invalid screens and invalid
levels fail loading. Write 80–250 words about working UI; use the Markdown subset
supported by `ui/Markdown.tsx`. Never describe planned controls as available.

### How a page is written

- A task is in numbered steps, and each step starts with what to do. A reference page may be a list.
- Bold means one thing: a name that is on the screen, written as it is there. `**Settings > Backup**` is a way to go,
  and `…` stands for a value: `**Copy for …**`. Names of other programs are in "quotes", keys of the keyboard are
  plain, and what a person types is `code`.
- A link to another page is `[Requests](./requests.md)`. The app opens it in the same panel, and the docs site makes it
  `/docs/guide/requests`. There are no links to a heading and none to other sites.

`names.test.ts` checks this for the guide and for the pages of the docs site (T17.W8). It reads the names from the
source of the app (`test/appNames.ts`), so nobody keeps a list: rename a button, and the pages that name it fail.
The docs site has a list of tasks, `guideTasks` in `docs-site/src/lib/guide-source.ts`. Give a new page its place
there.

`guidePages()` returns the index, `pageFor(screen)` the page named after the
screen (else the first matching page in filename order), and `searchGuide(query)`
ranked results. Name a screen's introductory page after the screen.

Page ids by kind (J7): `quickstart-<framework>`, `recipe-<task>`,
`troubleshoot-<problem>` and `reference-<screen or setting>`. Search shares command matching: title
prefix, title substring, then ordered characters across title and page text.
Guide results follow the routes, places and actions in Quick open. In the palette, `?` limits the
list to guide pages and `>` to actions (A5).

Use `<HelpLink page="endpoints">Learn more</HelpLink>` to open a page, or
`<HelpIcon text="A route is an address." page="endpoints" />` for a popover
with an optional Learn more action. `Hint` delegates to HelpIcon so existing
labels work unchanged. The help trigger uses an accessible button role to avoid
stealing an implicit form label from its input. Popovers stay inside their
owning dialog's focus boundary. The shell supplies `GuideContext` and renders
HelpSheet. Help opened from Connect stays nested so Escape returns to Connect.

## Add a tip

Place `<Tip id="stable-feature-tip" screen="endpoints">One accurate sentence.</Tip>`
near the relevant content. Use a stable, unique id; changing it shows the tip again.
C6 contains exactly two tips: Home selection and Endpoints actions.

Dismissals use `mockrain.tips.dismissed` (a JSON list of ids). The
`mockrain.tips.enabled` preference defaults to on. Storage reads and writes are
caught; controls still work in the current window when storage is blocked.
The guide's footer has Show tips (a toggle) and Reset tips and tours, and the
Help menu and palette have the same two commands (Hide tips or Show tips, and
Reset tips and tours). Reset clears dismissals and `mockrain.tours.seen`, and
keeps the enabled preference. Updates reach mounted tips
immediately and storage events keep other windows in sync.

## Get started and usage flags

The Get started checklist (A4, T17.J4) comes from `checklist.ts`, grouped into
Basics, Testing, Observe and simulate, and Power. The Workspace shows Basics, and
Help shows the others under More to try (T17.W7). Each item names a usage
flag, a guide page and where Show me goes (a backend's place or a rail area);
Show me opens that place with the page in the Guide panel. Items whose screen
is not built yet have `built: false` and do not show. The phase that builds
the screen sets it to true.

Items tick from real use, never from clicks on the list. `usage.ts` keeps the
flags in `mockrain.usage` on this computer only (nothing is sent anywhere).
`withUsage(api)`, applied once in `main.tsx`, records a flag when an admin call
that uses the feature succeeds (for example `PUT /scenarios/:id` for Switch a
scenario, `GET /openapi` for Export OpenAPI). Connect your app counts the first
request that the app did not send itself: Send in Routes and runner sends are ignored
for a few seconds, and so are requests through a share link. A screen whose
feature has no admin call can call `markUsed(flag)` itself.

## Tours

A tour (X6, T17.J5) dims the window, lights one part at a time and shows a
small card: → or Enter goes on, ← goes back, Esc leaves at any step. `tours.ts`
says where each tour runs (a place, an area or Home) and which guide pages
start it; `tourSteps.ts` holds the 3–5 steps and loads with the tour, off the
first paint. Steps point at the screens' own labels (for example
`[aria-label="URL"]`), so a tour needs no change to the screen; a step whose
part is not on screen shows its card in the middle. Tours start only from Show
me on Get started or in the Guide panel, never by themselves (J2's first run
will offer one once). Finished or left tours go into `mockrain.tours.seen`.

## Did you know and What's new

Home shows at most one Did you know (A8, T17.J6): the first entry in
`discovery.ts` `SUGGESTIONS` whose feature is built, not tried (its usage flag)
and not dismissed. Show me works as on Get started. Dismiss stores
`did-you-know-<flag>` with the tip dismissals, so it never comes back, and no
other suggestion appears until the app opens again. Hide tips hides it, and
Reset tips and tours brings dismissed suggestions back.

What's new reads `RELEASES` in `discovery.ts`, newest first; each release adds
an entry. The owner adds its date on the day (`docs/release-checklist.md`). An item can
name a picture; how to take them is under "Pictures of What's new". The What's new page in More
(`WhatsNewScreen.tsx`, T17.S8) lists every release and marks them seen. After an
update a dialog also shows the new ones, once per version, unless that page is
already open. Learn more opens an item's guide page. A first launch shows no
dialog and stores the newest version in `mockrain.whatsnew.seen`, so only later
updates show it. The
shortcuts sheet (⌘/) is `yard/ShortcutsSheet.tsx`. Both Did you know and What's
new load as their own chunks to keep the first paint small.

## First-run setup

`Onboarding.tsx` with `onboardingState.ts` (T17.J2) is a card on Home with five
steps: Welcome (the Shop API demo, recommended, or your own backend), your
framework, HTTPS on your devices, Connect your app (the snippet, a QR for a
phone, and the first request named when it arrives) and Next steps, which offers
the Mocks tour once. It opens by itself only on a first run (no saved state and
no backends) and stays, at the step it was left on, until Finish or Skip. Set up
in Home's header brings it back. State is `mockrain.onboarding` on this computer;
the framework picked there is the first snippet Connect shows. The card loads as
its own chunk.

## Shop API demo

The engine preset `shop-demo` (T17.J3) makes the sample; its definition is
`engine/src/demo-preset.ts` and its saved requests and environments are
`engine/src/demo-requests.ts`. The app side is `demo.ts` and `DemoCard.tsx`.
"Try the Shop API demo" on an empty Home, or Shop API demo in New backend, makes
it; the one-click path also starts it and saves the "Fresh demo" snapshot.
Backends made as the demo are kept in `mockrain.demo.paths`, and Home shows the
demo card for the first one in the list. Each entry in `DEMO_ITEMS` names its
guide page (a test checks it exists) and, where it has one, the place it opens.
Reset demo restores "Fresh demo"; the engine saves the state before it as an
automatic snapshot, so a reset can be undone from Snapshots. A demo found
running without "Fresh demo" gets one saved the first time the card shows.

Run `corepack yarn test` in the app. `content.test.ts` validates metadata,
coverage, ids, word counts and literal HelpLink/HelpIcon references throughout
`src/**/*.tsx`. Component and shell tests cover popover, persistence, focus,
the Guide panel following the screen, Help search and palette navigation. T17.C6, T17.J1, T17.J4, T17.J5 and T17.J6 are complete.

## Recipe pictures

Each `recipe-*.md` page has a light and a dark picture on the docs site. `scripts/guide-shots.mjs` takes them from the
web build of the app, with two sample backends. Add an entry to `RECIPE_SHOTS` when you add a recipe, then run this
in `app/` after `yarn workspace mockrain build:dashboard`, and look at what it made:

```sh
yarn screenshots --guide ../docs-site/public/guide-shots
yarn screenshots --guide ../docs-site/public/guide-shots --only recipe-error-states
```

A test of the docs site fails when a recipe has no picture. The script refuses a picture that shows the name, the
folders or the address of the computer it runs on. The screenshots workflow takes them too on each pull request that
changes a recipe, and keeps them in its artifact under `guide/`. The app itself does not show them.

## Pictures of What's new

What's new has a few pictures of its own, in `src/assets/whats-new/`. The same script takes them, from `RELEASE_SHOTS`.
Keep them few and small: every installer and the npm package hold them. After `build:dashboard`, run this in `app/` and
look at what it made:

```sh
yarn screenshots --whats-new src/assets/whats-new
yarn screenshots --whats-new src/assets/whats-new --only error
```

A new picture needs a line in `releasePictures.ts`. A test fails when one is missing or left over.
