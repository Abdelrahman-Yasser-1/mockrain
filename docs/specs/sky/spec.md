# Sky: the new look of the app and the docs site

Approved by the owner on 2026-12-29 from clickable examples. It replaces the look of "Familiar"
(`backend-app-v2/designs/8-familiar.html`). What the product does, its wording and its rules stay as they are in
`backend-app-v2/spec.md`.

- App: [`example/app/index.html`](example/app/index.html) (`?place=home|route|traffic|simulate`, `?tone=dark`)
- Docs site: [`example/docs/index.html`](example/docs/index.html) and [`docs.html`](example/docs/docs.html)
- Colours, corners and shadows: [`example/tokens.css`](example/tokens.css)

The examples show the direction with sample data. Real features always win: nothing that works today is removed.

## Rules

1. **Quick for developers.** From Home: make a route answer with an error in 2 clicks, open or switch a route in 1, see why
   a call failed in 1, slow every call down in 2 and go back to normal in 1, copy the address in 1. All of it by keyboard:
   ⌘K, ⌘↵, 1–9 for an answer, arrows in lists, Esc. Keys are never caught while someone types in a field.
2. **Calm.** Show what matters now, keep the rest one click away. White sheets on a sky, no lines between parts of the frame.
3. **Colour.** Main buttons are ink. Violet is for links, focus and the open tab. A running backend is green. A status always
   has its number and word, never colour alone. Text has 4.5:1 contrast in both tones.
4. **Changes** show their result at once, with Undo where it can be undone. Nothing moves under the pointer when a call arrives.
5. **Type** is Geist and Geist Mono, shipped with the app (SIL Open Font License), 13 px and up, method names 11 px.
6. **Icon** is Ice, and Silver in dark mode ([`docs/brand`](../../brand/README.md)).
7. **Window.** The desktop window fills the screen and is not resizable until small windows get their own work. The web
   dashboard keeps working from 800 px.
8. **Docs site.** Like the example, with a stronger top part and no rain animation.

## Tasks

Every task is a pull request into the branch `feat/sky`. When all are done, one pull request brings that branch to `main`,
and the owner merges it.

- [x] **S0** Icon, full-size window, this spec
- [x] **S1** Colours, type and controls: tokens, fonts, buttons, fields, tabs, menus, dialogs
- [x] **S2** Frame: pill menu on top, head with the backend, address, "Normal" control and Connect, sky
- [x] **S3** Home: folders, routes with their live answer, live calls with the chart
- [x] **S4** Routes: list, tabs, answers, parts of a route, send bar
- [x] **S5** Traffic, History and Simulate
- [ ] **S6** Requests, Data, Content
- [ ] **S7** Settings, Agents, Share, Connect, Help, About and what is left; old styles removed
- [x] **S8** Docs site: first page and docs pages
- [ ] **S9** New pictures of the app in the docs site, the guide and the design baseline
