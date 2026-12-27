# Dr. Unslopovich's diagnosis

Verdict: The bench is at the front of the shop now, and the last sign to a room that is not there is a green dot that
stays green after the power goes out.
Stack: Mockrain (`app/`), React 19 and Vite, the browser dashboard of the engine. Branch `ws17/w9-final-look`.
Reviewed: every place, in a running dashboard with Chromium at 1280, 1180 and 800 px in light and dark; Workspace,
Routes, Traffic, Data, Requests and Settings also at 375 and 1920 px and at 200% zoom. Top tasks: send a request to a
route and read the response, and make a route fail for an app.
Score: 20/24 Outpatient. Task path 4 · Truth 3 · Native fit 3 · States 4 · Access 3 · Specificity 3
Performance: Not profiled.

The first review (2026-12-01) had 15. The same agent that made the last fixes gave this score, so read the reasons more
than the number.

- **Task path 2 → 4.** Address, Send, the active response and the last response are on one screen. Three clicks after
  the name of a new backend show a 200. Send, Server error, Send again shows 500 in the same place.
- **Truth 2 → 3.** Every place in the bar works. Two things are still not true: Traffic calls a request of the engine
  "Your app", and the state of a backend stays Running when the dashboard has lost its server.
- **Native fit 3 → 3.** Real buttons, lists, trees and tabs, with their keys. In the browser, Back leaves the app.
- **States 2 → 4.** Empty, loading, failed, stopped, read-only and a lost connection were all opened and looked at.
- **Access 3 → 3.** Every stop of Tab is in view and shows the focus, every control has a name, 200% zoom works. Nobody
  listened to it with a screen reader.
- **Specificity 3 → 3.** The tree of routes with the response that an app gets now is this product's own. The rest is
  the quiet look of an API client, which the owner asked for.

## Noticeable

- `engine` (GraphQL): when the GraphQL view of a route opens, the engine reads its own schema through the route, and
  Traffic shows the call as "Your app". → Mark the call as the engine's own. It needs a change in the engine.
- `app/src/yard/BackendState.tsx`: the state stays Running while the bar above the page says that there is no
  connection. → Show the state as not known until the server answers.
- `app/src/requests`, `app/src/traffic`: JSON has one colour, and in Routes it has three. → Use the colours of the
  editor in these places too.

## Minor

- The refusal of a WebSocket says "endpoint", and the app says route.
- At 375 px the address of a route breaks over three lines. The app is made for 800 px and more.

## Ask first

- Back in the browser dashboard goes to the page before Mockrain. → Give each place an address. It changes how the
  window keeps its place, so it is a decision of the owner.

## Waived

- `clickable-div`, `components/SidePane.tsx`: a click beside the open list closes it. Escape and a button do the same.
- `placeholder-label`, `content/EntryPanel.tsx` and `settings/ServerSection.tsx`: both fields have a label. The
  placeholder is an example.
- `oops-error`, `lib/errors.ts`: the last words for a failure that has none of its own.

## Worth keeping

- The active response as a row of buttons with the status in each: the fastest way to break a route on purpose.
- Test draft, which shows an answer before an app can get it.
- Failed places that say what failed, why, and offer Try again.

## Not checked

- Performance.
- The window of the desktop app: the menu, the devices, the certificates.
- A screen reader's voice.
