# The final look (T17.W9)

Every place of the app was looked at in the browser dashboard, built from this branch, beside
[`8-familiar.html`](../designs/8-familiar.html): at 1280, 1180 and 800 px, in light and dark. Then each place was
looked at in seven more states. The score of the second design review is in
[`2026-12-27-familiar-unslop-review.md`](2026-12-27-familiar-unslop-review.md).

## What was fixed

| Where | What was wrong |
| --- | --- |
| Team server | The dashboard did not know that it was on a team server. A viewer saw the buttons that change something, Team was missing in Settings, and addresses said `localhost:0`. This was so since 2026-12-13 |
| Routes | A quick Send could get the response chosen before. Send waits now until the choice is saved |
| Routes | There was no way from a route to Requests. The call now has Open in Requests |
| Connect | Large empty gaps above and below the table of addresses |
| Every dialog | What is behind it got lighter in dark, and a confirm dialog hid the whole page. The design has `#0b132555` |
| JSON | The editor had the grey background and the colours of its library |
| Open tabs | The close button of the open tab was outside the window at 800 px |
| Settings | At 800 px the last sections were outside the window |
| Times | Each place wrote a time in its own way. One function writes them all now, in the form of the person's region |
| Names | Endpoint, scenario and collection were still used for route, response and table |
| Failed reads | One red line and no way back. Each place now says what failed and has Try again |
| Traffic | It said "No calls yet" before it had an answer from the backend |
| Content | At 800 px the column Updated was cut. It hides there. The number of missing languages is in words |
| Every place | When the server went away, the page said "Failed to fetch". A bar above the page says now that there is no connection |
| Docs site | A guide page showed its title twice |
| Engine | An unknown address answers "No route for GET …" |

## What still differs from the design file, and why

| Difference | Reason |
| --- | --- |
| The bar has Data, Content, Requests and More | The owner kept every place (ADR-023) |
| A route has six tabs under the address, the design has fewer | Rules and Settings of a route have no other home |
| The method in the address line is a list to choose from | The method of a route can be changed there |
| Inputs have a stronger border | The border of the design has less than 3:1 on its background (WCAG 1.4.11) |
| 4xx is amber and 5xx is red | The design has red for both. The app tells the mistake of the caller from that of the server |
| Language tabs wrap to a second line | "(missing)" is a word, because a colour alone says nothing to a screen reader |
| Traffic shows an address as it was sent, with `%20` | A person looks here for what the app really sent |

## The states

| State | What was seen |
| --- | --- |
| Empty | Each place says what belongs there and has the button that starts it |
| Loading | Grey shapes in the form of the page, no text |
| Failed | What failed, the reason of the engine, Try again. The focus stays in the page |
| Read-only | A viewer on a team server has no button that changes something. Send stays: a viewer may call the backend, as an app does |
| No connection | A bar above the page says it. The page stays, and the bar goes when the server answers again |
| Long names, German | Names are cut with three dots and have the whole name as their title. Nothing scrolls sideways |
| Arabic | Joined letters, from right to left, in the editor and in the preview |

## Keyboard and screen reader

`app/scripts/keyboard-walk.mjs` and `team-walk.mjs` run with every design check, in a real browser.

- From the Workspace to a route, another response, Send, 500, and back to Normal, with no click.
- A call in Traffic opens and closes. Connect gives the focus back when it closes.
- In ten places at 800 × 600, each stop of Tab is in the window and shows the focus.
- At 200% zoom, at 375 px and at 1920 px, Routes, Traffic, Data, Requests and Settings do not scroll sideways.
- Eight places have one main heading and one main part, and every control has a name.

This is the tree that the browser gives to a screen reader. Nobody listened to it with VoiceOver.

## The owner's review of 2026-12-23

The repository has no document of this review. ADR-023 keeps its main finding, and the tasks M5 to M21 came before it,
from the audit of 2026-12-15. Both are checked here.

| Point | Where it is solved now | What shows it |
| --- | --- | --- |
| Main finding: a person has to learn the layout before they can send one request | The first screen of a backend is Routes. A click on a route shows its address, Send and the response on one screen | Walk W9-keys, pictures `mocks-try-it` |
| M5 one set of controls | `ui/controls.tsx` | `controls.guard.test.ts`, pictures `agents-access`, `share-dialog`, `mocks-try-it`, `content-entry`, `new-backend` |
| M6 the size of a switch | `ui/controls.tsx` | `controls.test.tsx`, picture `settings-server` |
| M7 Send and Requests at 1180 px | Routes puts the response below the request. Requests has them as tabs when the pane is narrow | Pictures `mocks-try-it` and `requests-response` at 1180 px |
| M8 the rules of a built-in route | Routes, Rules; Body is filled with an example | `builtinRules.test.tsx`, `builtin-request.test.ts` |
| M9 the engine in development is current | `src-tauri/src/engine.rs` | Its tests |
| M10 the design check stops a change | `design-check.yml` | On again. Run 52181696200 failed on a change of one pixel |
| M11 safe presets | The presets of the engine | `preset-security.test.ts` |
| M12 the certificate follows the network | Settings, Server and HTTPS, and the Workspace | `certificate-addresses.test.ts`, `NetworkLine.test.tsx` |
| M13 Arabic in the editor | Content, an entry | `ContentEntries.test.tsx`, picture `content-entry-arabic` |
| M14 shapes while loading | Every place | `Skeleton.test.tsx` |
| M15 shortcuts follow the bar | The bar of ADR-023 has the order now | `Window.test.tsx` |
| M16 one hint at a time | The Workspace, and the foot of Settings | `Home.test.tsx`, `Window.test.tsx` |
| M17 double-click on the title bar | The desktop app | The capability test. Not tried again here |
| M18 Share says what is missing | Connect, Share a link | `Share.test.tsx` |
| M19 a token for each agent | Agents, in the desktop app | `mcp-agents.test.ts`, picture `agents-access` |
| M20 responses in turn | Routes, Mock response | `rotation.test.ts` |
| M21 made-up values that look real | Data, Generate rows… | `fake.test.ts`, `TablesScreen.test.tsx` |

## WebKit

The Mac app uses WebKit, and the pictures use Chromium. The WebKit of Playwright is not installed on the computer that
was used, and it was not downloaded. Routes, Traffic, Data, Content and Connect were opened in the WebKit of macOS 27
instead, with a small test window outside the repository, at 1280 and 800 px in dark.

- Each place has the same layout as in Chromium. Nothing scrolls sideways.
- In Traffic an open call stayed in its place (0 px) and kept the focus while more than 50 calls came in.
- Arabic is joined, and the JSON editor draws.

Not checked: light, and older versions. The app may start on macOS 12, whose WebKit does not have all the CSS that the
app uses (`:has()`, container queries, `color-mix()`).

## Left open

The third and the fourth are done since [`2026-12-28-ui-review.md`](2026-12-28-ui-review.md).

- The engine reads the schema of its own GraphQL route when that view opens, and Traffic shows the call as "Your app".
- The refusal of a WebSocket still says "No endpoint for this path."
- The state of a backend stays Running while the dashboard has no connection to its server.
- JSON in Traffic, History and Requests has one colour. In Routes it has the colours of the design.
- In the browser dashboard, Back leaves the app. It does not go to the place before.
