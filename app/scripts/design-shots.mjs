// Screenshots of the app's screens (spec ws17: phase D, the Agents screen and the Share dialog) at the window sizes the
// reviewer checklist names, 1280 × 800, 1180 × 760 and the 800 × 600 minimum, in dark and light, to hold against
// `docs/specs/backend-app-v2/designs/`.
//
// It creates a throwaway backends folder with three sample backends: Shop (the products preset, plus a GraphQL,
// WebSocket, SSE and capture route so every route kind has a screen), Empty (no routes) and Paused (never started). It
// runs the engine's `web` command, signs in, sends Shop a few requests so Traffic has rows, then takes each visit below
// at each size and tone. A visit that cannot be reached is logged and listed under `skipped` in `design-shots.json`,
// with the reason; the run fails only when no screenshot was taken at all.
//
// Build the web dashboard first (`yarn workspace mockrain build:dashboard`) and install Chromium
// (`yarn playwright install chromium`). Run: `node scripts/design-shots.mjs --out <dir>`.
//
// The design gate (spec T17.M10) also needs lossless files:
//   --png                     also writes `<visit>-<size>-<tone>.png` next to each JPEG (the baselines are these).
//   --compare <baselineDir>   writes the PNG files, compares each with the file of the same name in <baselineDir>,
//                             writes `diff-<name>.png` for every shot that moved and `compare.json`, and exits 1 when a
//                             shot differs by more than `--threshold` percent of its pixels (default 0.1), or when a
//                             baseline shot was not taken. A pixel differs when a channel moves by more than
//                             `--tolerance` (0 to 255, default 8). A shot with no baseline is listed as `new`.
//                             An absent or empty <baselineDir> skips the comparison with a notice.
// Baselines are made in CI only (Linux Chromium with the apt fonts): see `design-baseline/README.md`.
//
// The responsiveness check (spec T17.M23, UX review section 4):
//   --only <ids>              takes only these visits (comma-separated ids).
//   --port <n>                the first of the three sample backends' ports (default 8443, which the baselines show).
//   --layout                  visits every place at 800 × 600, 960 × 760, 1180 × 760 and 1440 × 900 in dark, and in each
//                             runs the review's two checks on `main`: no two sibling column boxes intersect (no-overlap),
//                             and no element that scrolls sideways is wider than its box, unless it is marked
//                             `data-scroll-x` (no-overflow). Writes `layout.json` and exits 1 when a check fails. The
//                             header and the status bar go through the same two checks.
//
// Every run also measures the bar of places (spec T17.W2, W2-AC-3): each of its buttons must be inside the window
// without scrolling. The run exits 1 when one is not. After the pictures it walks through a route (`route-walk.mjs`,
// T17.W3c), through Traffic and History (`calls-walk.mjs`, T17.W4) and from an empty Workspace to a first answer
// (`workspace-walk.mjs`, T17.W7), the main flows with the keyboard only (`keyboard-walk.mjs`) and a viewer on a team
// server (`team-walk.mjs`, both T17.W9), and exits 1 when a walk fails; `--only walk` runs the walks alone.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { chromium } from 'playwright';

import { decodePng, diffImages, encodePng } from './image-diff.mjs';
import { auditScreen } from './access-audit.mjs';
import { walkFlow } from './flow-walk.mjs';
import { walkCalls } from './calls-walk.mjs';
import { walkKeyboard } from './keyboard-walk.mjs';
import { walkRoutes } from './route-walk.mjs';
import { walkSections } from './sections-walk.mjs';
import { walkTeam } from './team-walk.mjs';
import { walkWorkspace } from './workspace-walk.mjs';
import { cli, maskLan, openPlace, serveMcp, signIn, startWeb } from './web-session.mjs';

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'design-shots' },
    png: { type: 'boolean', default: false },
    compare: { type: 'string' },
    threshold: { type: 'string', default: '0.1' },
    tolerance: { type: 'string', default: '8' },
    layout: { type: 'boolean', default: false },
    // Holds every screen against the checks of access-audit.mjs, in place of the pictures.
    audit: { type: 'boolean', default: false },
    // The first of the three sample ports. The baselines show 8443; pass another when this computer already uses it.
    port: { type: 'string', default: '8443' },
    // A comma-separated list of visit ids to take, for a quick look at a few screens.
    only: { type: 'string' },
  },
});
const out = resolve(values.out);
const baselineDir = values.compare === undefined ? undefined : resolve(values.compare);
const threshold = Number(values.threshold);
const tolerance = Number(values.tolerance);
if (!Number.isFinite(threshold) || threshold < 0 || !Number.isFinite(tolerance) || tolerance < 0) {
  console.error('--threshold and --tolerance are numbers of zero or more.');
  process.exit(2);
}
const writePng = values.png || baselineDir !== undefined;

const layoutMode = values.layout;
const auditMode = values.audit;
const only = values.only === undefined ? undefined : new Set(values.only.split(','));
const SIZES = auditMode
  ? [{ id: '1280', width: 1280, height: 800 }]
  : layoutMode
  ? [
      { id: '800', width: 800, height: 600 },
      { id: '960', width: 960, height: 760 },
      { id: '1180', width: 1180, height: 760 },
      { id: '1440', width: 1440, height: 900 },
    ]
  : [
      { id: '1280', width: 1280, height: 800 },
      { id: '1180', width: 1180, height: 760 },
      { id: '800', width: 800, height: 600 },
    ];
const TONES = layoutMode || auditMode ? ['dark'] : ['dark', 'light'];
const STEP_TIMEOUT = 10_000;

const nav = (name) => ({ role: 'navigation', name });
const inSettings = (name) => ({
  role: 'button',
  name,
  exact: true,
  within: nav('Settings sections'),
});
const inContent = (name) => ({
  role: 'button',
  name,
  exact: true,
  within: nav('Content sections'),
});
const inData = (name) => ({ ...inContent(name), within: nav('Data sections') });
const inTraffic = (name) => ({ role: 'tab', name, exact: true });
/** A route in the tree. In a narrow window the tree opens over the page first (see `showRoutes`). */
const route = (name) => ({ role: 'treeitem', name, inRoutes: true });
const products = route(/^GET \/products\b(?!\/)/);

/**
 * What to open and photograph. `backend` defaults to Shop; `place` is a place of the bar or a page of
 * More, by its name; Home is the Workspace. `steps` are clicked in order, then `probe` is waited for. Probes take an
 * accessible role and name, as `getByRole` does (names match case-insensitively unless `exact`).
 */
const manyTabs = [
  route(/^GET \/products\/search/),
  route(/^GET \/products\/:id/),
  route(/^GET \/app-config\b/),
  route(/^POST \/graphql/),
  route(/^POST \/products,/),
  { role: 'tab', name: 'Rules', exact: true },
  { role: 'switch', name: 'Needs sign-in', exact: true },
];
/** The list of Requests lies over the page in a narrow window. Wider there is no button, because it is beside the page. */
const savedRequests = { role: 'button', name: 'Saved requests', exact: true, ifVisible: true };
const VISITS = [
  { id: 'home', screens: 'A1', place: 'Home', probe: { role: 'heading', name: 'Workspace', level: 1 } },
  {
    id: 'home-answer',
    screens: 'A1',
    place: 'Home',
    steps: [{ role: 'button', name: 'Send a sample request', exact: true, within: { role: 'listitem', name: 'Shop', exact: true } }],
    probe: { role: 'region', name: 'Answer of Shop' },
  },
  {
    id: 'requests',
    screens: 'R1',
    place: 'Requests',
    steps: [
      savedRequests,
      { role: 'treeitem', name: /Create a product/ },
      { role: 'tab', name: /^Body/ },
    ],
    probe: { role: 'textbox', name: 'URL' },
  },
  {
    id: 'requests-response',
    screens: 'R1, R8',
    place: 'Requests',
    steps: [savedRequests, { role: 'treeitem', name: /List products/ }, { role: 'button', name: 'Send', exact: true }],
    probe: { role: 'tab', name: 'Timeline' },
  },
  {
    id: 'requests-list',
    screens: 'R1 (the list over the page at 800)',
    place: 'Requests',
    steps: [savedRequests],
    probe: { role: 'tree', name: 'Saved requests' },
  },
  {
    id: 'requests-folder',
    screens: 'R10',
    place: 'Requests',
    steps: [savedRequests, { role: 'treeitem', name: /^Shop API/ }],
    probe: { role: 'region', name: 'Folder Shop API' },
  },
  {
    id: 'requests-environments',
    screens: 'R9',
    place: 'Requests',
    steps: [savedRequests, { role: 'radio', name: 'Environments', force: true }, { role: 'button', name: /^Staging/, within: nav('Environment list') }],
    probe: { role: 'heading', name: 'Staging' },
  },
  {
    id: 'requests-history',
    screens: 'R11',
    place: 'Requests',
    steps: [savedRequests, { role: 'button', name: 'History', exact: true, within: { role: 'complementary', name: 'Saved requests' } }],
    probe: { role: 'region', name: 'History' },
  },
  {
    id: 'connect',
    screens: 'C1',
    place: 'Routes',
    steps: [{ role: 'button', name: 'Connect', exact: true }],
    probe: { role: 'button', name: 'Copy base URL', exact: true },
  },
  {
    id: 'connect-agents',
    screens: 'C1, G2 (Connect, AI agents)',
    place: 'Routes',
    steps: [
      { role: 'button', name: 'Connect', exact: true },
      { role: 'tab', name: 'AI agents', exact: true },
    ],
    probe: { role: 'tabpanel', name: 'AI agents' },
  },
  { id: 'help', screens: 'A7 (T17.W5)', place: 'Help', probe: { role: 'heading', name: 'Help', level: 1 } },
  {
    id: 'help-page',
    screens: 'A7 (a page of the guide)',
    place: 'Help',
    steps: [{ role: 'button', name: /^Read more/ }],
    probe: { role: 'button', name: 'Back to Help', exact: true },
  },
  {
    id: 'quick-open',
    screens: 'X2 (T17.W5)',
    place: 'Routes',
    steps: [{ role: 'button', name: /^Quick open/ }],
    probe: { role: 'combobox', name: /./, within: { role: 'dialog', name: /./ } },
  },
  { id: 'whats-new', screens: 'A8', place: "What's new", probe: { role: 'heading', name: "What's new", level: 1 } },
  { id: 'about', screens: 'S8', place: 'About', probe: { role: 'heading', name: 'About', level: 1 } },
  { id: 'share', screens: 'I2', place: 'Share', probe: { role: 'heading', name: 'Share', level: 1 } },
  {
    id: 'mocks-params',
    screens: 'E1',
    place: 'Routes',
    steps: [products],
    probe: { role: 'button', name: 'Send', exact: true, within: { role: 'group', name: 'Request' } },
  },
  {
    id: 'mocks-request',
    screens: 'E1, E2',
    place: 'Routes',
    steps: [products, { role: 'tab', name: 'Rules' }],
  },
  {
    id: 'mocks-responses',
    screens: 'E3',
    place: 'Routes',
    steps: [products, { role: 'tab', name: 'Mock response' }],
  },
  {
    id: 'mocks-try-it',
    screens: 'E4',
    place: 'Routes',
    steps: [products, { role: 'button', name: 'Send', exact: true, within: { role: 'group', name: 'Request' } }],
    probe: { role: 'button', name: 'Copy the response body' },
  },
  {
    id: 'mocks-checks',
    screens: 'E5',
    place: 'Routes',
    steps: [route(/^GET \/app-config\b/), { role: 'tab', name: 'Checks' }],
  },
  {
    id: 'mocks-add',
    screens: 'E6',
    place: 'Routes',
    steps: [
      { role: 'button', name: 'New route', within: { role: 'complementary', name: 'Routes' }, inRoutes: true },
    ],
    probe: { role: 'heading', name: 'Add routes' },
  },
  {
    id: 'mocks-import',
    screens: 'E6',
    place: 'Routes',
    steps: [
      { role: 'button', name: 'New route', within: { role: 'complementary', name: 'Routes' }, inRoutes: true },
      { role: 'radio', name: 'Import a file' },
    ],
    probe: { role: 'button', name: 'Choose a file…' },
  },
  {
    id: 'mocks-graphql',
    screens: 'E7',
    place: 'Routes',
    steps: [route(/^POST \/graphql/)],
    probe: { role: 'form', name: 'GraphQL operation' },
  },
  {
    id: 'mocks-websocket',
    screens: 'E7',
    place: 'Routes',
    steps: [route(/^GET \/live\/orders/)],
    probe: { role: 'form', name: 'Send a message' },
  },
  { id: 'mocks-sse', screens: 'E7', place: 'Routes', steps: [route(/^GET \/live\/feed/)] },
  {
    id: 'mocks-capture',
    screens: 'E7',
    place: 'Routes',
    steps: [route(/\/inbox\/stripe/)],
    probe: { role: 'button', name: 'Clear' },
  },
  // Everything about a route itself, and the response of a route that is written by hand (T17.W3c).
  {
    id: 'mocks-settings',
    screens: 'E2',
    place: 'Routes',
    steps: [products, { role: 'tab', name: 'Settings' }],
    probe: { role: 'form', name: 'Edit GET /products' },
  },
  {
    id: 'mocks-response-fixed',
    screens: 'E3',
    place: 'Routes',
    steps: [route(/^GET \/app-config\b/), { role: 'tab', name: 'Mock response' }],
    probe: { role: 'button', name: 'Test draft' },
  },
  // An image and a document in place of the JSON (T17.X2), each with its preview.
  {
    id: 'mocks-response-image',
    screens: 'E3',
    place: 'Routes',
    steps: [route(/^GET \/app-config\b/), { role: 'tab', name: 'Mock response' }, { role: 'combobox', name: 'What it sends', choose: 'An image' }],
    probe: { role: 'img', name: /^Preview of / },
  },
  {
    id: 'mocks-response-document',
    screens: 'E3',
    place: 'Routes',
    steps: [route(/^GET \/app-config\b/), { role: 'tab', name: 'Mock response' }, { role: 'combobox', name: 'What it sends', choose: 'A document' }],
    probe: { text: 'document.pdf' },
  },
  // The tree with its filters open. In the narrow window it lies over the page.
  { id: 'mocks-tree', screens: 'E1', place: 'Routes', steps: [{ role: 'button', name: 'More filters', inRoutes: true }], probe: { role: 'dialog', name: 'More filters' } },
  // Several open routes, one with unsaved edits, and the question before such a tab closes (T17.W3a).
  { id: 'mocks-tabs', screens: 'E1, E2', place: 'Routes', steps: manyTabs, probe: { role: 'tab', name: 'POST /products, Unsaved edits' } },
  {
    id: 'mocks-close-tab',
    screens: 'E2',
    place: 'Routes',
    steps: [...manyTabs, { role: 'button', name: 'Close POST /products' }],
    probe: { role: 'alertdialog', name: 'Save the changes to POST /products?' },
  },
  { id: 'mocks-empty', screens: 'E8, X2', backend: 'Empty', place: 'Routes' },
  { id: 'mocks-stopped', screens: 'X3', backend: 'Paused', place: 'Routes' },
  {
    id: 'content-tables',
    screens: 'D2',
    place: 'Data',
    probe: { role: 'grid', name: 'Records of products' },
  },
  {
    id: 'content-record',
    screens: 'D3',
    place: 'Data',
    steps: [{ role: 'button', name: 'New record' }],
    probe: { role: 'heading', name: 'New record' },
  },
  {
    id: 'content-fields',
    screens: 'D4',
    place: 'Data',
    steps: [{ role: 'tab', name: /^Fields/ }],
    probe: { role: 'table', name: 'Fields of products' },
  },
  {
    id: 'content-users',
    screens: 'D5',
    place: 'Data',
    steps: [inData('Users and tokens'), { role: 'button', name: 'sam', exact: true }],
    probe: { role: 'region', name: 'User sam' },
  },
  { id: 'content-media', screens: 'D6', place: 'Content', steps: [inContent('Media')] },
  {
    id: 'content-entries',
    screens: 'D1',
    place: 'Content',
    probe: { role: 'button', name: 'New entry' },
  },
  {
    id: 'content-entry',
    screens: 'D1',
    place: 'Content',
    steps: [{ role: 'button', name: 'New entry' }],
  },
  {
    id: 'content-entry-arabic',
    screens: 'D1 (Arabic, right to left)',
    place: 'Content',
    steps: [{ role: 'button', name: /^Open / }, { role: 'tab', name: /^ar/ }],
    probe: { role: 'tab', name: /^ar/ },
  },
  {
    id: 'content-entry-nine-locales',
    screens: 'D1 (nine locales, M4)',
    place: 'Content',
    steps: [{ role: 'button', name: /^Open / }],
    probe: { role: 'button', name: 'More languages' },
  },
  {
    id: 'content-types',
    screens: 'D7',
    place: 'Content',
    steps: [inContent('Content types'), { role: 'button', name: 'Announcement', exact: true }],
    probe: { role: 'table', name: 'Fields of Announcement' },
  },
  {
    id: 'content-type-dialog',
    screens: 'D7 (Edit type)',
    place: 'Content',
    steps: [inContent('Content types'), { role: 'button', name: 'Announcement', exact: true }, { role: 'button', name: 'Edit type' }],
    probe: { role: 'dialog', name: 'Edit Announcement' },
  },
  {
    id: 'content-languages',
    screens: 'D7 (languages)',
    place: 'Content',
    steps: [inContent('Languages'), { role: 'button', name: 'ar', exact: true }],
    probe: { role: 'region', name: 'Language ar' },
  },
  {
    id: 'agents',
    screens: 'G1, G2',
    place: 'Agents',
    probe: { role: 'heading', name: 'Agents', level: 1 },
  },
  {
    id: 'agents-access',
    screens: 'G1, G2 (T17.M19)',
    place: 'Agents',
    // The web dashboard has no MCP, so this one takes its answers from an engine that runs as in the desktop app.
    mcp: true,
    probe: { role: 'region', name: 'Agent tokens' },
  },
  {
    id: 'new-backend',
    screens: 'A3 (T17.M5)',
    place: 'Home',
    steps: [{ role: 'button', name: 'New backend', exact: true }],
    probe: { role: 'dialog', name: 'New backend' },
  },
  {
    id: 'mocks-failed',
    screens: 'X4 (T17.W9)',
    place: 'Routes',
    fails: '/definition',
    probe: { role: 'button', name: 'Try again', exact: true },
  },
  {
    id: 'share-dialog',
    screens: 'I1 (Connect, Share a link)',
    place: 'Routes',
    steps: [
      { role: 'button', name: 'Connect', exact: true },
      { role: 'tab', name: 'Share a link', exact: true },
    ],
    probe: { role: 'tabpanel', name: 'Share a link' },
  },
  { id: 'history', screens: 'R11', place: 'History', probe: { role: 'table', name: 'Sent requests' } },
  {
    id: 'history-detail',
    screens: 'R11',
    place: 'History',
    steps: [{ role: 'button', name: 'POST /products', exact: true, within: { role: 'table', name: 'Sent requests' } }],
    probe: { role: 'region', name: 'Sent request' },
  },
  {
    id: 'traffic-live',
    screens: 'T1',
    place: 'Traffic',
    probe: { role: 'table', name: 'Requests' },
  },
  {
    id: 'traffic-detail',
    screens: 'T2',
    place: 'Traffic',
    steps: [
      {
        role: 'button',
        name: 'POST /products',
        exact: true,
        within: { role: 'table', name: 'Requests' },
      },
    ],
    probe: { role: 'region', name: 'Request detail' },
  },
  { id: 'traffic-log', screens: 'T3', place: 'Traffic', steps: [inTraffic('Server log')] },
  { id: 'traffic-send', screens: 'T4', place: 'Traffic', steps: [inTraffic('Send to app')] },
  {
    id: 'settings-server',
    screens: 'S1, S2',
    place: 'Settings',
    probe: { role: 'navigation', name: 'Settings sections' },
  },
  { id: 'settings-responses', screens: 'S1', place: 'Settings', steps: [inSettings('Responses')] },
  // Simulate is its own place (T17.S5).
  {
    id: 'settings-simulate',
    screens: 'S3',
    place: 'Simulate',
    probe: { role: 'radiogroup', name: 'Delay before each answer' },
  },
  {
    id: 'simulate-parts',
    screens: 'S3 (every part open)',
    place: 'Simulate',
    steps: ['Network', 'Faults', 'Test mode'].map((name) => ({ role: 'heading', name, level: 2 })),
    probe: { role: 'switch', name: 'Test mode' },
  },
  {
    id: 'settings-sign-in',
    screens: 'S4',
    place: 'Settings',
    steps: [inSettings('Sign-in and OAuth')],
  },
  {
    id: 'settings-push',
    screens: 'S5',
    place: 'Settings',
    steps: [inSettings('Push and webhooks')],
  },
  {
    id: 'settings-tests',
    screens: 'S6',
    place: 'Settings',
    steps: [inSettings('Automated tests')],
  },
  { id: 'settings-backup', screens: 'S8', place: 'Settings', steps: [inSettings('Backup')] },
];

/** Shop gets one route of each kind the products preset lacks. */
const EXTRA_ROUTES = [
  { id: 'graphql', type: 'graphql', method: 'POST', path: '/graphql' },
  { id: 'live.orders', type: 'websocket', method: 'GET', path: '/live/orders' },
  { id: 'live.feed', type: 'sse', method: 'GET', path: '/live/feed' },
  { id: 'stripe', type: 'inbox', method: 'POST', path: '/inbox/stripe' },
  // A fixed-response route, because Checks (E5) shows on those only.
  {
    id: 'app.config',
    type: 'static',
    method: 'GET',
    path: '/app-config',
    body: { maintenance: false },
  },
];

function locate(page, probe) {
  const scope = probe.within === undefined ? page : locate(page, probe.within);
  if (probe.text !== undefined) return scope.getByText(probe.text, { exact: true }).first();
  return scope
    .getByRole(probe.role, {
      name: probe.name,
      exact: probe.exact === true,
      ...(probe.level === undefined ? {} : { level: probe.level }),
    })
    .first();
}

/** Up to 940 px wide the tree of routes is closed until the header's button opens it over the page (T17.W3a). */
async function showRoutes(page) {
  const toggle = page.getByRole('button', { name: 'Show or hide the routes' });
  await toggle.waitFor({ timeout: STEP_TIMEOUT });
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click({ timeout: STEP_TIMEOUT });
}

function card(page, backend) {
  return page.getByRole('listitem', { name: backend, exact: true });
}

async function goHome(page) {
  await page.keyboard.press('Escape');
  await openPlace(page, 'Workspace', STEP_TIMEOUT);
  await page.getByRole('heading', { name: 'Workspace', level: 1 }).waitFor({ timeout: 30_000 });
}

/** Starts a backend from its Home card. Waits for the card first, because Home draws its cards after the first load. */
async function start(page, backend) {
  const toggle = card(page, backend).getByRole('button', { name: /^(Start|Stop)$/ });
  await toggle.waitFor({ timeout: 30_000 });
  if ((await toggle.textContent())?.trim() === 'Start') {
    await toggle.click({ timeout: 30_000 });
    await card(page, backend)
      .getByRole('button', { name: 'Stop', exact: true })
      .waitFor({ timeout: 30_000 });
  }
}

/** Opens the visit's backend and place from Home, so each visit starts from the same screen. */
async function open(page, visit) {
  /** Without its place in the history of the tab, a reload does not return to the screen of the visit before. */
  const startAgain = async (key) => {
    await page.evaluate((name) => { localStorage.removeItem(name); history.replaceState(null, ''); }, key);
    await page.reload();
  };
  const backend = visit.backend ?? 'Shop';
  if (visit.place === 'Routes') {
    // Open tabs and unsaved edits stay from one visit to the next, so Routes starts without them (T17.W3a).
    await startAgain('mockrain.signal.v5');
  }
  if (visit.place === 'Home') {
    // A backend keeps that it answered a sample request, and then the next step is another one (T17.W7).
    await startAgain('mockrain.sampled');
  }
  await goHome(page);
  if (visit.place === 'Home') return;
  if (['Agents', 'Share', "What's new", 'About', 'Help'].includes(visit.place)) {
    await openPlace(page, visit.place, STEP_TIMEOUT);
    return;
  }
  await card(page, backend)
    .getByRole('button', { name: `Open ${backend}`, exact: true })
    .click({ timeout: STEP_TIMEOUT });
  await openPlace(page, visit.place, STEP_TIMEOUT);
}

/**
 * What changes on every run: clock times, the milliseconds each sample request took, and the last-hour chart, whose
 * bars and "peak at" time move with the minute the run happens in.
 */
const VOLATILE =
  'time, .md-response-fact, .runner-history-grid td:nth-child(4), .call-row .call-duration, .call-facts, [aria-label="Recent from your app"] td:nth-child(4), [aria-label="Last hour"] .traffic-hour-head .traffic-mono, .traffic-bars';

/**
 * A masked time still takes the width of its text, and "1:05 PM" is narrower than "12:05 PM", so a table column or a
 * line of text moved with the hour the run happened in. Before each shot every time element gets one fixed width for
 * its kind (a date and time, or a clock time), and so does the time a call took. So the layout no longer depends on
 * when the shots are taken.
 */
function steadyTimes() {
  for (const time of document.querySelectorAll('time')) {
    const width = /\d{4}/.test(time.textContent ?? '') ? 24 : 12;
    time.style.display = 'inline-block';
    time.style.width = `${String(width)}ch`;
    time.style.overflow = 'hidden';
    time.style.whiteSpace = 'nowrap';
    time.style.verticalAlign = 'bottom';
  }
  // How long a call took: "12 ms" is wider than "3 ms", and what stands after it moved.
  for (const took of document.querySelectorAll('.md-response-fact, .runner-history-grid td:nth-child(4)')) {
    if (!/\d ms$/.test(took.textContent ?? '')) continue;
    if (took.matches('td')) took.style.minWidth = '12ch';
    else took.style.cssText += '; display: inline-block; width: 9ch; overflow: hidden; white-space: nowrap';
  }
}

/**
 * The UX review's two layout checks (section 4), run in the page on `main`. No-overlap: in every grid or row-flex box,
 * no two in-flow children intersect by more than a pixel. No-overflow: no element whose `overflow-x` is not `visible`
 * is wider inside than its box (by more than 2 px), unless it or an ancestor is marked `data-scroll-x`. Text cut with
 * an ellipsis and a text field's own text are not counted: neither scrolls the layout. The window itself must not
 * scroll sideways either.
 */
function layoutProblems() {
  const problems = [];
  const main = document.querySelector('main');
  if (main === null) return ['no main element'];
  const name = (element) => {
    const label = element.getAttribute('aria-label');
    const classes = [...element.classList].slice(0, 2).join('.');
    return `${element.tagName.toLowerCase()}${classes ? `.${classes}` : ''}${label ? `[${label}]` : ''}`;
  };
  const visible = (element) => {
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (style.position === 'absolute' || style.position === 'fixed') return false;
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  if (document.documentElement.scrollWidth > window.innerWidth + 2)
    problems.push(`window scrolls sideways (${document.documentElement.scrollWidth} > ${window.innerWidth})`);
  const frame = [...document.querySelectorAll('.yard-header, .yard-status')];
  for (const element of [main, ...main.querySelectorAll('*'), ...frame]) {
    if (!visible(element)) continue;
    const style = getComputedStyle(element);
    const flexRow = style.display.includes('flex') && !style.flexDirection.startsWith('column');
    if (style.display.includes('grid') || flexRow) {
      const children = [...element.children].filter(visible);
      const boxes = children.map((child) => child.getBoundingClientRect());
      for (let a = 0; a < boxes.length; a += 1)
        for (let b = a + 1; b < boxes.length; b += 1) {
          const x = Math.min(boxes[a].right, boxes[b].right) - Math.max(boxes[a].left, boxes[b].left);
          const y = Math.min(boxes[a].bottom, boxes[b].bottom) - Math.max(boxes[a].top, boxes[b].top);
          if (x > 1 && y > 1)
            problems.push(`overlap: ${name(children[a])} and ${name(children[b])} in ${name(element)}`);
        }
    }
    // Text cut with an ellipsis, and a text field's own text, are not sideways scroll.
    const clipsText = style.textOverflow === 'ellipsis' || element.matches('input, textarea');
    if (style.overflowX !== 'visible' && !clipsText && element.scrollWidth > element.clientWidth + 2 && element.closest('[data-scroll-x]') === null)
      problems.push(`overflow: ${name(element)} (${element.scrollWidth} > ${element.clientWidth})`);
  }
  return [...new Set(problems)];
}
/** W2-AC-3: every button of the bar of places is inside the window, and the bar does not scroll. */
function barProblems() {
  const bar = document.querySelector('nav[aria-label="Places"]');
  if (bar === null) return ['no bar of places'];
  const problems = [...bar.querySelectorAll('button')].flatMap((button) => {
    const box = button.getBoundingClientRect();
    const inside = box.height > 0 && box.top >= 0 && box.left >= 0 && box.bottom <= window.innerHeight && box.right <= window.innerWidth;
    return inside ? [] : [`${button.textContent} is outside the window`];
  });
  return bar.scrollHeight > bar.clientHeight ? [...problems, `the bar scrolls (${bar.scrollHeight} > ${bar.clientHeight})`] : problems;
}
const layout = [];
/** What the audit found: the finding, and the screens and looks that have it. */
const audit = new Map();
const hiddenButtons = [];
let failedWalks = [];

const visits = new Map(
  VISITS.map((visit) => [visit.id, { id: visit.id, screens: visit.screens, shots: {} }]),
);
const skipped = [];
let taken = 0;

/** True while a visit wants the answers about MCP from the engine that runs as in the desktop app. */
let withMcp = false;
const refuse = (routed) => routed.fulfill({ status: 500, contentType: 'application/problem+json', body: '{"detail":"The file backend.json could not be read."}' });

async function take(page, visit, size, tone) {
  const key = `${size.id}-${tone}`;
  const failing = visit.fails === undefined ? undefined : `**/__admin/b/*${visit.fails}`;
  withMcp = visit.mcp === true;
  try {
    if (failing !== undefined) await page.route(failing, refuse);
    await open(page, visit);
    for (const action of visit.steps ?? []) {
      // An `ifVisible` step is clicked only when it shows, as a folded list's strip does in a narrow window.
      if (action.ifVisible === true) {
        const shows = await locate(page, action).waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false);
        if (!shows) continue;
      }
      if (action.inRoutes === true) await showRoutes(page);
      if (action.choose !== undefined) {
        await locate(page, action).selectOption({ label: action.choose }, { timeout: STEP_TIMEOUT });
        continue;
      }
      // `force`: the input of a radio lies unseen over its label, which Playwright takes for something in the way.
      await locate(page, action).click({ timeout: STEP_TIMEOUT, force: action.force === true });
    }
    if (visit.probe !== undefined)
      await locate(page, visit.probe).waitFor({ timeout: STEP_TIMEOUT });
    // Let transitions and late queries settle.
    await page.waitForTimeout(700);
    if (auditMode) {
      for (const { look, problem } of await auditScreen(page)) audit.set(problem, [...(audit.get(problem) ?? []), `${visit.id} (${look})`]);
      taken += 1;
      return;
    }
    const bar = await page.evaluate(barProblems);
    if (bar.length > 0) hiddenButtons.push(`${visit.id} (${key}): ${bar.join('; ')}`);
    if (layoutMode) {
      const problems = [...(await page.evaluate(layoutProblems)), ...bar];
      layout.push({ visit: visit.id, size: size.id, problems });
      if (problems.length > 0) console.warn(`layout ${visit.id} (${size.id}): ${problems.join('; ')}`);
    }
    await page.evaluate(steadyTimes);
    const file = `${visit.id}-${key}.jpg`;
    await page.screenshot({ path: join(out, file), type: 'jpeg', quality: 80 });
    if (writePng) {
      // The lossless file the baselines and the diff use. Times and durations change on every run, so they are
      // painted over; animations are off so a transition cannot catch the shot half way.
      await page.screenshot({
        path: join(out, `${visit.id}-${key}.png`),
        type: 'png',
        animations: 'disabled',
        caret: 'hide',
        mask: [page.locator(VOLATILE)],
        maskColor: '#808080',
      });
    }
    visits.get(visit.id).shots[key] = file;
    taken += 1;
    console.log(`saved ${file}`);
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message.split('\n')[0] : String(failure);
    skipped.push({ visit: visit.id, size: size.id, tone, reason });
    console.warn(`skipped ${visit.id} (${key}): ${reason}`);
    // What the page showed when the visit failed, to see why without a rerun.
    await page.screenshot({ path: join(out, `skipped-${visit.id}-${key}.jpg`), type: 'jpeg', quality: 70 }).catch(() => undefined);
  } finally {
    if (failing !== undefined) await page.unroute(failing, refuse);
  }
}

const work = mkdtempSync(join(tmpdir(), 'design-shots-'));
const backends = join(work, 'backends');
mkdirSync(backends);
mkdirSync(out, { recursive: true });
// Each gets its own port, because `create` gives every new backend the same default.
const create = (dir, name, preset, port) =>
  execFileSync(
    process.execPath,
    [cli, 'create', join(backends, dir), '--name', name, '--preset', preset, '--port', port],
    {
      stdio: 'inherit',
    },
  );
const firstPort = Number(values.port);
create('shop', 'Shop', 'products', String(firstPort));
create('empty', 'Empty', 'empty', String(firstPort + 1));
create('paused', 'Paused', 'empty', String(firstPort + 2));
const shopFile = join(backends, 'shop', 'backend.json');
const shop = JSON.parse(readFileSync(shopFile, 'utf8'));
shop.endpoints.push(...EXTRA_ROUTES);
// One content type with an entry, so Content shows its entries (D1) and fields (D7) screens.
// Nine locales (M4): the tabs wrap and the ninth goes behind the More menu; pa-Arab is right to left, ku-Latn is not.
shop.content = {
  locales: ['en', 'ar', 'fr', 'es', 'de', 'tr', 'fa', 'pa-Arab', 'ku-Latn'],
  defaultLocale: 'en',
};
shop.contentTypes = [
  {
    name: 'announcement',
    label: 'Announcement',
    localized: true,
    fields: [
      { name: 'title', type: 'string', label: 'Title', required: true },
      { name: 'body', type: 'richText', label: 'Body (Markdown)' },
    ],
    seed: [
      {
        slug: 'welcome',
        status: 'published',
        values: {
          en: { title: 'Welcome', body: 'A **local announcement** from Shop.' },
          ar: { title: 'أهلاً بك', body: 'إعلان **محلي** من المتجر.' },
        },
      },
    ],
  },
];
writeFileSync(shopFile, `${JSON.stringify(shop, null, 2)}\n`);
// Saved requests, so Requests shows its collection list and not only the empty state.
const collection = join(backends, 'shop', 'requests', 'Shop API');
mkdirSync(collection, { recursive: true });
mkdirSync(join(collection, 'Cart and checkout'), { recursive: true });
for (const [name, method, path, more = {}] of [
  ['1 List products', 'GET', '/products?limit=10'],
  ['2 Create a product', 'POST', '/products', { headers: [{ name: 'Accept-Language', value: 'ar-EG' }], body: { kind: 'json', text: '{\n  "title": "Desk lamp",\n  "price": 40\n}' } }],
  ['Cart and checkout/Add a product to the cart of the customer', 'POST', '/products'],
])
  writeFileSync(
    join(collection, `${name}.json`),
    `${JSON.stringify({ method, url: `{{baseUrl}}${path}`, headers: [], ...more }, null, 2)}\n`,
  );
const environments = join(backends, 'shop', 'environments');
mkdirSync(environments, { recursive: true });
writeFileSync(
  join(environments, 'Staging.json'),
  `${JSON.stringify({ variables: [{ name: 'baseUrl', value: 'https://staging.example.com' }, { name: 'apiKey', secret: true }] }, null, 2)}\n`,
);

// The same sample for the engine with MCP, with a home folder of its own, because the tokens for agents are kept there.
cpSync(join(backends, 'shop'), join(work, 'agents'), { recursive: true });
mkdirSync(join(work, 'home'));

const web = await startWeb(backends);
let agents;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await maskLan(context);
  if (only === undefined || only.has('agents-access')) {
    agents = await serveMcp(context, join(work, 'agents'), { ...process.env, HOME: join(work, 'home'), USERPROFILE: join(work, 'home') }, () => withMcp);
    for (const agent of [{ name: 'Claude Code', profile: 'standard' }, { name: 'Test runner', profile: 'read-only' }]) await agents.ask('/mcp/agents', agent);
  }
  const page = await context.newPage();
  await signIn(page, web.origin, web.code);
  await start(page, 'Shop');
  await start(page, 'Empty');
  // A few requests so Traffic has rows: a list, a create, a miss and a captured webhook.
  const base = `http://127.0.0.1:${String(shop.port)}`;
  const json = { 'content-type': 'application/json' };
  for (const [path, init] of [
    ['/products', {}],
    [
      '/products',
      { method: 'POST', headers: json, body: JSON.stringify({ title: 'Desk lamp', price: 40 }) },
    ],
    ['/products/999999', {}],
    [
      '/inbox/stripe',
      { method: 'POST', headers: json, body: JSON.stringify({ type: 'charge.succeeded' }) },
    ],
  ]) {
    await fetch(`${base}${path}`, init).catch((failure) =>
      console.warn(`request ${path} failed: ${String(failure)}`),
    );
  }
  // And a few sends from the app itself, so History has rows: from Requests, from a route, and one that fails.
  const { csrf } = await page.evaluate(async () => (await fetch('/__session')).json());
  for (const [path, body] of [
    ['/runner/send', { request: { method: 'GET', url: '{{baseUrl}}/products?limit=10', headers: [] }, environment: 'Local' }],
    ['/try', { method: 'POST', path: '/products', headers: [['content-type', 'application/json']], body: '{"title":"Desk lamp","price":40}' }],
    ['/try', { method: 'GET', path: '/products/999999', headers: [] }],
    // Two people to sign in as, so Users and tokens has rows.
    ['/users', { username: 'sam', password: 'sampass', email: 'sam@example.com', firstName: 'Sam', lastName: 'Reed' }],
    ['/users', { username: 'noor', password: 'noorpass', email: 'noor.alhashimi@example.com', firstName: 'Noor', lastName: 'Al-Hashimi' }],
    ['/users/1/token', {}],
  ]) {
    const status = await page.evaluate(
      async ([url, token, text]) => (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': token }, body: text })).status,
      [`/__admin/b/shop${path}`, csrf, JSON.stringify(body)],
    );
    if (status >= 300) console.warn(`the send ${path} got ${String(status)}`);
  }
  for (const tone of TONES) {
    await page.emulateMedia({ colorScheme: tone });
    await page.evaluate((value) => localStorage.setItem('studio.theme.v1', value), auditMode ? 'system' : tone);
    await page.goto(`${web.origin}/`);
    await page
      .getByRole('heading', { level: 1 })
      .first()
      .waitFor({ state: 'attached', timeout: 30_000 });
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const visit of VISITS) if (only === undefined || only.has(visit.id)) await take(page, visit, size, tone);
    }
  }
  if (!layoutMode && !auditMode && (only === undefined || only.has('walk'))) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, { place: 'Routes' });
    failedWalks = [
      ...(await walkRoutes(page)),
      ...(await walkCalls(page, base)),
      ...(await walkKeyboard(page)),
      ...(await walkSections(page, base)),
      ...(await walkWorkspace(browser)),
      ...(await walkTeam(browser)),
      ...(await walkFlow(browser)),
    ];
  }
} finally {
  await browser.close();
  web.child.kill('SIGTERM');
  agents?.child.kill('SIGTERM');
  rmSync(work, { recursive: true, force: true });
}

if (auditMode) {
  const found = [...audit].map(([problem, places]) => ({ problem, places })).sort((a, b) => b.places.length - a.places.length);
  writeFileSync(join(out, 'audit.json'), `${JSON.stringify({ checked: taken, found, skipped }, null, 2)}\n`);
  for (const { problem, places } of found) console.log(`${problem}\n    ${String(places.length)} times, first in ${places.slice(0, 3).join(', ')}`);
  console.log(`${String(found.length)} findings on ${String(taken)} screens, ${String(skipped.length)} skipped.`);
  process.exit(found.length > 0 || skipped.length > 0 ? 1 : 0);
}
if (layoutMode) {
  const failed = layout.filter((entry) => entry.problems.length > 0);
  writeFileSync(join(out, 'layout.json'), `${JSON.stringify({ failed: failed.length, checked: layout.length, layout, skipped }, null, 2)}\n`);
  for (const size of SIZES) {
    const rows = layout.filter((entry) => entry.size === size.id);
    const bad = rows.filter((entry) => entry.problems.length > 0);
    console.log(`${size.id}: ${String(rows.length - bad.length)} of ${String(rows.length)} visits pass${bad.length > 0 ? ` (fails: ${bad.map((entry) => entry.visit).join(', ')})` : ''}`);
  }
  if (failed.length > 0 || skipped.length > 0) process.exitCode = 1;
}
const result = {
  sizes: SIZES.map((size) => size.id),
  tones: TONES,
  visits: [...visits.values()],
  skipped,
};
writeFileSync(join(out, 'design-shots.json'), `${JSON.stringify(result, null, 2)}\n`);
if (taken === 0 && only?.has('walk') !== true) {
  console.error('No screenshot was taken.');
  process.exit(1);
}
console.log(`${taken} screenshots in ${out}, ${skipped.length} skipped`);
if (baselineDir !== undefined) process.exitCode = compareWithBaseline();
if (hiddenButtons.length > 0) {
  console.error(`W2-AC-3 fails, a button of the bar is not visible:\n${hiddenButtons.join('\n')}`);
  process.exitCode = 1;
} else console.log('W2-AC-3 holds: every button of the bar is visible in every picture.');
if (failedWalks.length > 0) {
  console.error(failedWalks.join('\n'));
  process.exitCode = 1;
}

/**
 * Compares each PNG taken with the baseline of the same name. Returns the exit code: 1 when a shot moved by more than
 * the threshold or a baseline shot was not taken, and 0 otherwise (also when there is no baseline yet).
 */
function compareWithBaseline() {
  const names = existsSync(baselineDir)
    ? readdirSync(baselineDir).filter((name) => name.endsWith('.png'))
    : [];
  if (names.length === 0) {
    console.log(`::notice::No baseline in ${baselineDir}, so nothing was compared.`);
    return 0;
  }
  const takenFiles = new Set(
    readdirSync(out).filter((name) => name.endsWith('.png') && !name.startsWith('diff-')),
  );
  const shots = [];
  for (const name of [...new Set([...names, ...takenFiles])].sort()) {
    if (!takenFiles.has(name)) {
      shots.push({ name, status: 'missing', differing: null, total: null, percent: null });
      continue;
    }
    if (!names.includes(name)) {
      shots.push({ name, status: 'new', differing: null, total: null, percent: null });
      continue;
    }
    const result = diffImages(
      decodePng(readFileSync(join(baselineDir, name))),
      decodePng(readFileSync(join(out, name))),
      tolerance,
    );
    const percent = (result.differing / result.total) * 100;
    if (result.differing > 0 && result.diff !== null) {
      writeFileSync(join(out, `diff-${name}`), encodePng(result.diff));
    }
    shots.push({
      name,
      status: percent > threshold || !result.sameSize ? 'failed' : 'passed',
      sameSize: result.sameSize,
      differing: result.differing,
      total: result.total,
      percent: Number(percent.toFixed(4)),
    });
  }
  const failed = shots.filter((shot) => shot.status === 'failed' || shot.status === 'missing');
  writeFileSync(
    join(out, 'compare.json'),
    `${JSON.stringify({ threshold, tolerance, failed: failed.length, shots }, null, 2)}\n`,
  );
  for (const shot of shots) {
    if (shot.status === 'passed') continue;
    const detail = shot.percent === null ? '' : ` (${String(shot.percent)}% of the pixels)`;
    console.error(`${shot.status}: ${shot.name}${detail}`);
  }
  console.log(
    `${String(shots.length - failed.length)} of ${String(shots.length)} shots match the baseline (threshold ${String(threshold)}%, tolerance ${String(tolerance)}).`,
  );
  return failed.length > 0 ? 1 : 0;
}
