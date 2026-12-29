# Changelog

## Unreleased

- Requests shares the Routes send bar below the editor. History and collection runs show status words beside the codes.
- Data and Content show their sections beside the work area or above it in narrow windows. Data cells follow the text direction while you edit.

- Traffic and History show status words and 24-hour times. Open a call to see problems and actions below it.
- Simulate and the header share delay presets, including 500 ms.

- Home groups routes by folder. Change a response in place or open a call in Traffic.
- Routes shows live responses beside paths, numbered choices and a send bar below the editor.
- Home and the other places now sit at the top of the window. More holds the places that don’t fit.
- The backend name, state, address and simulation controls stay together above the open place.
- The app uses Geist and Geist Mono in both light and dark mode.
- A new icon: Ice, and Silver in dark mode.
- The desktop window opens at the full size of the screen. It can't be resized for now.
- Back and Forward in the web dashboard return to the backend, screen and item you visited.
- Traffic shows Mockrain as the source when it reads a GraphQL schema.
- A WebSocket connection to a missing route now gets the same 404 message as an HTTP request.
- Reset to seed keeps seeded rows with their original owners and signs everyone out.
- A GraphQL connection that is closing no longer runs what arrives on it.
- The JSON of a response has colours in Traffic, History and Requests too, not only in Routes.
- When the dashboard loses its connection, a backend shows State unknown, and no longer Running.
- A route that has its own server-error response no longer shows a second Server error beside it.
- Before the first Send, the request has more of the window. After it, the response has half, or the part you chose.
- Folders of routes read as names: App config, GraphQL. The calls below a route are Recent calls, with their number.
- Quieter buttons and signs: the same icons everywhere, a search sign in the filters, and done steps step back.
- Docs: a new look, and a first page that starts with a demo you can use. The rain animation is gone.
- Docs: the guide's pages are in groups that open, and the site has the colours of the app.

## 1.0.0-beta.1 - 2026-12-28

The first beta, to try before 1.0.0. Things can still change. Mockrain gives your app a backend that runs on your
computer, so you can build and test the app before the real backend is ready, or without it. Use the desktop app, the
dashboard in a browser, or the `mockrain` command.

### Start a backend

- Begin with a sample: a shop, a mobile app with accounts and notifications, a table of tasks, or a blank backend. Or
  import what you have: OpenAPI, Postman, Insomnia, Bruno, Mockoon, a HAR file or cURL commands. You see what an import
  changes before it is written.
- The Workspace has one row for each backend, with its state and one next step: Start, Send a sample request, then
  Connect your app.
- A backend is a folder with a `backend.json` that you can keep in git. Its routes and data come back after a restart.

### Choose what your app gets

- Active response switches a route in one click: Normal, Not found, Rate limited, Server error, or a response of your
  own. Your app gets it on its next call, and Undo puts it back. Fail once makes one call fail.
- Mock response edits one response. Test draft tries it while your app still gets the saved one. JSON that is not valid
  says where it breaks and cannot be saved.
- Conditions choose a response by the request, such as a header or a value in the body. Responses can also take turns.
- A route can answer with an image or a document that Mockrain makes: PNG, JPEG, SVG, PDF, Word, CSV or text, with the
  size, the look and the words you choose. A file of an exact size, up to 500 MB, tests a large download.
- Responses can hold values of the call and made-up names, dates, addresses, images and documents.
- Tables and accounts refuse a wrong field and name it. Any other route can have rules for its calls: a wrong call is
  noted in Traffic, or refused if you choose that.

### Send calls yourself

- Send calls a route from its own page. Params, Headers and Body are for that call only, and Act as signs it in as one
  of your users. The answer shows below, with its status, time, size and the reason it was chosen.
- Requests keeps calls to any API as files in the folder of the backend, with folders, environments, variables, tests
  and runs. It also opens WebSockets and event streams, and sends GraphQL.
- History has what you sent, from every place, and sends it again.

### See what your app calls

- Traffic shows each call as it arrives: where it came from, which response it got and why, with the request beside the
  response. It keeps up to 10,000 calls while it is open.
- From a call you can open its route, send it again, copy it as cURL, or save its answer as a response of the route.
- Checks lists the calls that broke your OpenAPI file.
- Calls without a route can go on to the real API, so you can mock one route and use the real ones for the rest. Its
  answers can be recorded and made into routes.

### Test a bad network

- Simulate makes every answer slow, gives a slow connection, lets some calls fail or drop, or closes every connection. A
  change works at once, has Undo, and shows in the header while it is on.
- A single route can have its own delay and faults.

### Data, people and content

- Data has the tables behind your routes. Edit cells in place, change many records at once, and move records with JSON
  or CSV files.
- Table routes list, search, filter, sort and page, create, change and delete, also one row for each person.
- Users can sign in, register, change or reset a password, set a photo and delete their account. You can issue a token
  for any of them, and use OAuth.
- Content has entries in several languages, with drafts, a time to publish and earlier versions, and a place for media.

### Connect and share

- Connect has the address for this computer, a simulator, an emulator and a phone on your Wi-Fi, with a QR code and code
  to copy for your framework. It helps devices to trust HTTPS.
- A share link lets a person outside your network reach a backend, for the hours you choose or until you stop it. It
  needs the free tool `cloudflared`.
- The team server is one place for the backends of a team, with roles.
- Export the routes as OpenAPI or Postman, or the whole backend as one archive.

### Work with an AI agent

- Claude Code, Codex and Cursor can read a backend and change its routes and data over MCP. You choose what they may do,
  see what they did, and can undo each batch of changes.

### In a terminal and in tests

- `npx mockrain` opens the dashboard in a browser. Other commands serve, create, import, export and back up a backend,
  run saved requests, and write TypeScript types. It needs Node 24.3 or later.
- `mockrain/test` starts a backend inside Jest or Vitest, with clean data for each test file.

### Made for daily work

- Light and dark, down to a window of 800 × 600 px. Every place works with the keyboard, and Quick open finds routes,
  places, actions and help. Focus, contrast and names were checked for WCAG 2.2 AA; no screen reader was used.
- Edits that are not saved stay while you look elsewhere, and closing a tab asks first.
- Help has the whole guide, with recipes, tours and the shortcuts of your computer. The same guide is on the docs site.
- When something crashes, the app offers a report. You read and change the text first, and nothing is sent by itself.
  There is no telemetry.

### Good to know

- The installers for macOS, Windows and Linux are not signed, so your system warns you the first time. The guide page
  [Install the app](guide/install.md) says what to press, and how to check the file.
- The app does not update itself. Download the next version from the same page, or update it with Homebrew.
- When a backend stops, each route goes back to its Normal response, and Traffic starts empty.
- The page for AI agents is in the desktop app only. In a terminal, use `mockrain mcp`.
- PNG, JPEG and PDF files have no Arabic letters. Use SVG or Word for them.
- Using the real API for the rest, and recording its answers, have no page in the app yet. The guide says what to write
  in `backend.json`: [Mock some routes and proxy the rest](guide/settings-proxy.md) and [Record real
  responses](guide/settings-proxy-record.md).

### If you used a build from before the first release

- The app was called by another name for a while. The command, the packages, the data folder (`~/.mockrain`), the
  variables (`MOCKRAIN_*`), the headers (`x-mockrain-*`), the cookies and the API keys (`mkr_`) have Mockrain names now.
- Endpoints, scenarios and collections are called routes, responses and tables. The names in `backend.json` did not
  change.
- Try it is now Send, Home is the Workspace, and Fields and locales is split into Content types and Languages.
- A backend made with the Mobile app sample is stricter: a wrong sign-in gets 401, a wrong field 422, and adding a
  product needs a sign-in and a title. Backends that you have already do not change.
- ⌘1 to ⌘7 follow the order of the bar (Ctrl on Windows and Linux).
