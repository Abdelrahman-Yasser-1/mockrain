# Accessibility audit (T17.K3)

2026-12-28. WCAG 2.2, level AA, on the web dashboard with a real engine.

## How

`node app/scripts/design-shots.mjs --audit --out <folder>` opens each of the 67 screens that the design check knows, and
`app/scripts/access-audit.mjs` looks at each one in light and dark at 1280 and 800 px, at 200% zoom, in forced colours and
with reduced motion. The checks are our own: `axe-core` would be a new dependency, so it was not installed. They were
first tried on a page with planted faults and found each one.

| Subject | What is checked |
| --- | --- |
| Names and roles | Every control has a name, ids point to something, tabs and items are in their list |
| Contrast | Text 4.5 (large 3), placeholders 4.5, the edge of a field 3 |
| Focus | Every stop shows a mark, also in forced colours. The order is in `keyboard-walk.mjs`, which CI runs |
| Targets | 24 × 24 px, or enough room around |
| Structure | One main heading, no level left out, one main landmark, navigation with names |
| Zoom | At 200% nothing scrolls sideways and no control is cut away |
| Motion | With reduced motion nothing moves by itself or slides |
| Live messages | Read in the code: a message after an action needs a role |

## Found and fixed

| Fault | Where |
| --- | --- |
| In forced colours (high contrast on Windows) most controls did not show the focus, because the ring is a shadow | Nearly every screen |
| The open language of an entry never showed the focus: the line under it hid the ring | Content, an entry |
| The edge of fields had a contrast of 1.4 to 2.3 | Records and entries, the address in Routes and Requests, code fields, Quick open |
| Brackets in the light JSON editor had a contrast of 3.9 | Every JSON editor |
| Headings left out a level: h1, then h3 or h4 | An opened call, Last response, pages with nothing in them |
| Targets under 24 px beside another one | The checkbox in the route filter, "More open routes" |
| Six messages after an action were not spoken: a failed export, a folder that is not empty, a wrong value for many records, wrong headers of a folder or an environment, a name that is taken | Routes, New backend, Data, Requests |

## Left

- The 60 bars of the last hour in Traffic are 17 px wide or less. They are one row, the arrow keys go through them, and the
  table below has the same calls.

## Not proven

- No screen reader was used. The checks read names and roles; how it sounds in VoiceOver or NVDA needs a person.
- Forced colours were emulated in Chromium, not seen on Windows.
- The desktop window was not driven: macOS has no WebDriver for its web view. It shows the same pages.
- If a name makes sense, and if a message comes at the right time, a script cannot say.
