# Changelog

## Unreleased

### App

- A new window. A narrow bar at the left holds Routes, History, Traffic, Simulate, Data, Content and Requests, with
  More (Workspace, Settings, Agents, Share, What's new, About) and Help at its foot. Data and Content are two places
  now, and History has a place of its own.
- The header names the backend. Its name opens the list of all backends, New backend, Open folder and Import. The state
  beside it starts, stops and restarts the backend, changes its port and copies its base URL.
- Routes has a tree of folders that you can fold, filter and make wider, and every route opens in a tab. Edits you have
  not saved stay while you move between tabs, and closing a tab asks: Save, Discard or Cancel. The tabs, the folded
  folders and the width come back after a restart. In a narrow window the tree opens over the page.
- A route shows its full address with Send. Send works from every view with ⌘ Enter (Ctrl+Enter), also inside an
  editor, and the last response shows below the request, with its status, time and size and why it came. Drag the line
  between them, or move it with the arrow keys. In a narrow window they are one column. This replaces Try it.
- Params, Headers and Body are the call that Send sends. They stay while you use other tabs, and never change the route.
  Mock response, Rules, Checks and Settings are the route itself.
- Send tells you before the call about a param without a value or a body that is not valid JSON, and sends it anyway.
  A call can be cancelled, and a call that fails says what happened and what to do.
- Open in Traffic goes from a response to its request in Traffic. Quick open sends a route: type a part of its path.
- Simulate starts with the delay: No delay, 250 ms, 1500 ms, 3000 ms or your own. Check the effect opens Routes or
  Traffic. The network, the faults and test mode are folded until you use them. A change works at once, says so and has
  Undo, so there is no Save here any more. The session mode is now in Settings, Sign-in and OAuth.
- Help is a page: how to show an error, test a draft and connect your app, the shortcuts of your computer, then the whole
  guide with its search, the tours and What's new. F1 opens it, and ⇧⌘/ opens the guide beside the place you are in.
- Quick open lists routes first. Type any part of a path and press Enter to open the route. Then come places and actions,
  then the guide, and New route is always the last line.
- Connect starts with the base URL and Copy base URL, and has a new tab, AI agents, with the setup to copy.
- The Workspace has one row for each backend, with its state, its address and one next step: Start, then Send a sample
  request, with the answer in the row, then Connect your app. A new backend waits there. Its menu has the rest, now
  also Export and the path of its folder.
- A backend that stopped by itself says so, with its log and Start again, in place of Could not start.
- Get started has the five first tasks. The others are in Help, under More to try.
- Settings, Agents, Share, What's new and About have one look, with a column that is easy to read.
- Active response: one button for each response of a route, with its status: Normal, your own, Not found, Rate limited
  and Server error. A click changes what your app gets at once, with Undo. New response makes your own, and Fail once
  makes one request fail in two clicks. Beside it you choose Matching, In turn or Random.
- Mock response is an editor for one response, with Format, Reset, Test draft and Save. Its state is in words: Saved,
  Unsaved draft, or Invalid JSON with the line, the column and what to change. JSON that is not valid cannot be saved.
- Mock response sends an image or a document too. Choose An image in What it sends, and nothing else is needed. Format,
  size and words come first, and the rest is under More options. The preview shows the picture, or the name, type, pages
  and size of the document, and a wrong value says why beside its field.
- The last response shows a picture as a picture, and a document as its name, type and size.
- The list of made-up values has `{{fake.document}}`, the address of a document.
- Fixed: on a slow computer the keyboard focus could get lost after the last item of a list in Content was deleted.
- Params, Headers and Body of a route have Open in Requests, which takes the call there so you can save it. A
  header with a token or key stays behind, and Act as goes along as the name of the user.
- Fixed: a Send right after choosing another response could still get the one before. Send now waits for the choice.
- Rules shows what was missing or wrong in the last request of the route.
- Settings of a route has every setting that the engine knows, for every kind of route, with an example of the response:
  counts, different values, one row for each person, lists that load page by page, fixed values, new password with a
  code, closing an account and the profile photo too. Capture webhooks can be made in the app. Saving a route keeps
  every field, also one that the app does not show.
- Traffic and History have the same table: time, method and path, status and source, and in Traffic also the response and
  the duration. A row opens in place, with the request and the response side by side. From there: Open route, Send again,
  Copy response, Copy as cURL, Save as response and Open in Requests. Filters have Reset filters and a count.
- Source says where a call came from: your app, Requests, a route, a draft test or the share link. An open call also says
  which device or program sent it.
- History shows what you send from every place, not only from Requests. A send can be sent again from there.
- Clear traffic keeps the calls away when you come back, with Undo, and never touches History.
- Traffic keeps 10,000 calls in place of 500, and an open call stays open and in its place while new ones arrive.
- Fixed: a cURL command copied from the app read a file of your computer when the body of the call started with `@`.
- Traffic has Requests, Server log and Send to app as tabs at its top. Save as mock and Save as scenario are now called
  Save as response.
- Send works on a route that accepts uploads: it sends a small text file that you can change.
- Settings, Responses has the status for a wrong request and for a wrong password.
- The calls that you send from the app are marked in From your app, and are not counted there.
- Fixed: in a narrow window the page jumped to the last response when a view of a route opened.
- Connect, Settings and the guide say This computer, because the app runs on Windows and Linux too.
- After Escape, Tab leaves a JSON editor. The list of keyboard shortcuts says it.
- In the desktop app ⌘W closes the tab, in Routes and in Requests, and ⇧⌘W closes the window. ⌃Tab and ⌃⇧Tab move
  between tabs. On Windows and Linux: Ctrl+W, Ctrl+Shift+W, Ctrl+Tab and Ctrl+Shift+Tab.
- What is simulated shows in the header in place of the amber bar, with Open Simulate and Turn off.
- Requests looks and works like Routes: the same address line with Send, the same tabs and the same response. The saved
  requests are a tree of folders in folders that you can fold, filter and make wider, with Collections and Environments
  at its top. A folder has a page of its own to run, rename, reorder and move it, also without dragging. In a narrow
  window Saved requests is a button with its name.
- Data and Content have the page of the other places: the title, how much it holds, one line, then a table. App users,
  content types and languages open in their row, with what you can do there.
- Content has four sections now: Entries, Content types, Languages and Media. Fields and locales is gone: the fields of
  a type are in its row, and Languages adds and removes a language and chooses the default.
- In a narrow window the sections of Data and Content are one row that scrolls to the open one, and no name is cut.
- New status bar: the calls since the backend started, the delay, your unsaved drafts and Help.
- The places have new keys: ⌘1 to ⌘7 in the bar's order, ⌘0 for the Workspace and ⌘, for Settings (Ctrl on Windows and
  Linux). ⌘B shows and hides the routes.
- In the web dashboard, Profile and Sign out moved from the foot of the page to your initials in the header.
- The app has a ribbon logo, new light and dark colours and the system font. Main actions have white text on violet.
  A visible ring shows which control has keyboard focus.
- Fixed: Settings could not be saved on a backend whose allowed origins use any port (`http://localhost:*`), which
  every new backend except Mobile app starts with. Check an origin understands them too.
- Fixed: leaving Settings, or a route with edits, dropped unsaved edits without asking. They now wait
  until you save, discard or close the app, and saving them keeps whatever was saved elsewhere since. A record or an
  entry with unsaved changes asks before you leave it for another place.
- Fixed: switching the backend while Requests was open wrote the open requests of the first backend over those of the
  second.
- Fixed: Change port and other links to Settings did nothing while Simulate was open, and switching the backend left
  Simulate.
- Fixed: the palette and the menus still said Home, Mocks and Content; the header showed Mac shortcuts on Windows
  and Linux; Workspace cards in one row were not level.
- Fixed: Requests showed a collection's requests beside its name, cut to one letter; the choices in Set up and the
  checkbox in a parameter row are drawn as they should be.
- Fixed: Checks did not list the requests that a backend refused with 422, as new backends from the Mobile app preset
  do, and Strict said 400 there. It reads both and names the status that the backend uses.
- Installers for macOS (Apple silicon and Intel), Windows and Linux (AppImage and .deb), with SHA-256 sums. They are not
  signed yet; the guide page "Install the app and open it the first time" says what to press.
- When the window, an engine or the app itself crashes, the app says so and offers a report. You see the exact text first,
  without secrets, headers, bodies, your home folder and your name, and can change it. Nothing is sent by itself.
- On Windows and Linux: a second start shows the window that is already open, folders open in the system's file manager,
  the engine and what it started end with the app, and shortcuts are shown with Ctrl.
- The app says route, response and table everywhere. The import, Settings, New backend, Agents and the backup check
  still had the old names endpoint, scenario and collection.
- Agents: an undone batch has Bring it back on the same line. In a browser the page says where an agent can be connected.
- The example of a route with one row for each person leaves out whose row it is, as the response does.
- Connect shows its addresses and the snippet without the empty space between them.
- Fixed: the dashboard of a team server did not know that it was on one. A viewer saw every button that changes
  something, Team was missing in Settings, and addresses said localhost. Roles, Team and the right address are back.
- When the server of the dashboard goes away, a bar above the page says so. It said "Failed to fetch".
- A place that cannot be read says what failed and has Try again. Traffic no longer says "No calls yet" before it knows.
- JSON has the colours of the app in both tones: its background, and one colour each for names, text and numbers.
- What is behind a dialog gets darker in both tones. In dark it got lighter, and a confirm dialog hid the whole page.
- An open tab keeps its close button in view at 800 px, Settings shows all its sections there, and every clock time has
  the same form.
- The dashboard opens on the last place without a wait, and the other places open at once too. Before, a grey stand-in
  stayed for a third of a second.
- Fixed: a long table in Data ran out of the window, and its last records could not be reached, until Content was opened
  once.
- Easier to use with a keyboard, a screen reader or high contrast. The focus shows in high contrast too, and on the open
  language of an entry. Fields have a clearer edge, the brackets of JSON are easier to read in light, and the headings are
  in order. A failed export, a folder that is not empty and a wrong value or header are read out.

### Engine and package

- A route or a scenario can answer with an image that Mockrain makes: `file` in place of `body`. It is a PNG, JPEG or
  SVG with the size, style, colours and words that you choose, also with values from the request, or with the initials of
  a person. The same address gives the same image, or each request gets a new one. `bytes` makes a file of an exact
  length, up to 500 MB, to test a large download.
- The file can also be a document: a PDF, DOCX, CSV or text file with the pages or rows, paper, title and words that you
  choose. Made-up text fills the rest.
- `{{fake.image 400 300 png 'Red shoes'}}` and `{{fake.document 3 pdf 'Invoice 7'}}` give the address of such a file. The
  old forms did not change.
- The demo shop has a picture for each product, `GET /products/:id/image`, and an invoice for each order,
  `GET /orders/:id/invoice`.
- A reply with a header that cannot be sent no longer stops the backend when the connection should drop, and neither does
  a request for `//`.
- Fixed: a route could not answer with 1 MB of JSON. It got a 500 about placeholders, also when the body had none. A body
  without placeholders has no limit now, with or without a success wrapper.
- Fixed: a backend stopped when many large calls came faster than an open window could read them.
- An address that nothing answers says "No route for GET /path." The app and the guide say route too.
- The OpenAPI export and the TypeScript types describe what every route really sends and takes: without hidden fields and
  the owner, with `sortBy` and `order`, the marks of a deleted row, `dir` of content, all profile fields of a user, and
  the replies 400, 403 and 429. A PATCH asks for no field. The responses themselves did not change.
- Try it's example of a photo, a password change, closing an account and a public logout can be sent as it is or says
  what to fill in.
- A wrong body of an account route, or of a static route with request rules, says what to change ("Required.", "Must be a
  string.") in place of the validator's text.
- Two commands can open one new backend folder at the same moment, such as `mockrain serve` and `mockrain mcp`. One of
  them stopped with "table already exists", "file already exists" or "database is locked".
- AI agents can make every ability of a route: new MCP tools `create_collection`, `add_collection_field`,
  `create_content_type` and `set_error_status`. A dry run of `create_endpoint` and `update_endpoint` checks the route
  against its table, and a refused change names each wrong field.
- `PUT /settings/responses` takes `loginFailureStatus` too.
- A new backend from the Mobile app preset has everything a mobile app calls: notifications in two pages with an unread
  count, notification settings, messages to support, help articles in English and Arabic, a profile photo, a new password
  with a code, sign-out, deleting an account, and editing, deleting, sorting and categories of products. It is stricter
  than before: a wrong sign-in returns 401, a wrong field 422, adding a product needs a sign-in and a `title`, and a
  person who registers is stored. Backends that you already have do not change.
- Guide pages with examples to copy: a notifications screen, settings for each person, a new password with a code,
  deleting an account, and a profile photo.

- The history of sent requests knows where each one came from: Requests, a route or a draft test. It also has the name of
  the response, and you can remove a single entry (`DELETE /runner/history/:id`) or list and clear one source
  (`?source=route`). The newest 200 of each source stay. Files from before still open.
- `POST /try` sends a request from a route's screen over the admin API, as the web dashboard does.
- Fixed: the history was lost when its file grew over 4 MB. Now only the oldest entries go.
- Fixed: a send from a route in the web dashboard never ended when the backend cut the response off (`dropRate`).
- The npm package now holds its LICENSE. `yarn workspace mockrain check:package` packs it, installs it in empty folders and
  uses it there, and CI does the same on pull requests. Nothing is published yet.

- Table routes can do more: lists that page with `next` and `before` (`listShape: "cursor"`), the different values of a
  field (`values`), a number of rows (`count`), a change of every matching row (`updateAll`), a PUT that changes only what
  it gets (`partial`), an `update` by POST, fixed filters and values (`where`, `set`), one row for each signed-in user
  (`single`) and a plain `{ "success": true }` (`reply`). See
  [Actions of a table route](guide/reference-table-actions.md).
- An id that is no number responds with `invalidStatus` and names `params.id` when you set it. Without it: 404, as before.
- Renaming a field also renames it in a route's `ownerField`. The OpenAPI export names the `successStatus` of an update or
  delete.

- Reset passwords, delete accounts and set profile photos. See [Account actions](guide/reference-account-actions.md) and
  [Profile photo](guide/reference-account-photo.md).
  Public logout accepts a refresh token. Set `auth.loginFailureStatus` to 401 for a wrong username or password.

- Set `invalidStatus` to 422 to use one status for invalid fields and taken values. Without it, the defaults stay 400 and 409.
- Fixed a taken username returning 500 in Jest. The response now names `body.username`.

- Added a [mobile app contract](docs/specs/backend-app-v2/mobile-app-contract.md) with HTTP tests for supported calls.

- The npm package ships a minified build (its public API and its types are unchanged), a lighter deterrent against
  casual reading and patching; the source stays public and MIT. Its main entry (`import { Engine } from 'mockrain'`)
  now carries types too, and the logo ships as `mockrain/logo.svg`.

### Guide and docs site

- The error states recipe says that a stopped backend goes back to Normal.
- New pages: [Images and documents in a response](guide/response-files.md), [Fields of a file](guide/reference-response-files.md) and
  [Test a download with a large file](guide/recipe-large-download.md).
- Every page of the guide uses the names that are on the screen now, with numbered steps for each task. Pages link to
  each other, in the app and on the site.
- The site opens with three commands that start a backend and ask it for a product, and the answer to expect. The pages
  of the guide are in the order you need them: start, connect an app, show an error, save a response, inspect calls,
  send requests, then the reference.
- Every recipe on the site has a picture of the new app, light and dark. A click shows it large.
- New documentation site (`docs-site/`, Fumadocs): the app's guide and a package reference, with search and
  per-framework quick starts. Built and tested in CI on `docs-site/**` and `guide/**` changes.

### Repository

- The design check walks through the whole app once: from a new backend to an export, a restart, and everything back.
- CI holds performance budgets (`app/scripts/budgets.mjs`): the start of the engine and the dashboard, Traffic with
  10,000 calls, and a response of 1 MB.
- New vector logo: an SVG mark shared by the app, the npm package (`mockrain/logo.svg`) and the generated icons.
- Moved to its own repository, with its history.
- Removed the names left from the original template project: the npm packages are now `mockrain` and `mockrain-app`, and the data folder
  (`~/.mockrain`), environment variables (`MOCKRAIN_*`), headers (`x-mockrain-*`), cookies, API key prefix (`mkr_`),
  bundle id, test kit (`setupMockrainBackend` from `mockrain/test`) and the Mobile app preset id use Mockrain names.
- Renamed the app to Mockrain, with a new icon from the Mockrain logo. Its earlier working name is gone everywhere: the
  second command name is removed, and settings saved under the old name move to the new one at the next launch.
