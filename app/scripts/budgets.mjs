// The performance budgets (spec T17.K3): measures the engine and the web dashboard in a real browser and exits 1 when
// something is over its budget in `budget-rules.mjs`. It runs the engine as the npm package ships it.
//
// Build first: `yarn workspace mockrain build:dashboard && yarn workspace mockrain build`.
// Run: `node scripts/budgets.mjs [--port 8443] [--out <file.json>] [--slow 4]`. `--slow` makes the processor of the page
// that many times slower, to see how a slow computer does.
//
// Every time in the page is taken by the clock of the page itself. Playwright looks at a page again only after 100 to
// 500 ms, so a time taken from outside says more about Playwright than about the app.
//
// 10,000 rows come only in one way: Traffic stays open while that many calls arrive. The engine keeps its last 500 and
// sends only those to a page that opens, so after a reload, or after another place was open, there are at most 500. So
// the calls are really sent here, while Traffic is open.
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { chromium } from 'playwright';

import { BUDGETS, judge, table } from './budget-rules.mjs';
import { openPlace, packedCli, signIn, startWeb } from './web-session.mjs';

const { values } = parseArgs({ options: { port: { type: 'string', default: '8443' }, out: { type: 'string' }, slow: { type: 'string', default: '1' } } });
const TIMEOUT = 15_000;
const ROWS = 10_000;
const REPLAYED = 500;
/** The calls of Traffic go to this many addresses in turn. */
const PRODUCTS = 20;
const measured = Object.fromEntries(Object.keys(BUDGETS).map((id) => [id, []]));
const note = (id, value) => { measured[id].push(value); };

if (!existsSync(packedCli)) {
  console.error('There is no engine/dist. Run `yarn workspace mockrain build` first.');
  process.exit(2);
}

/** Rows of JSON whose text, written with `indent`, is as long as it can be without passing `most` characters. */
function rowsUpTo(most, indent, about) {
  const make = (count) => ({ about, rows: Array.from({ length: count }, (_, id) => ({ id, name: `Item ${String(id)}`, price: id / 4, tags: ['new', 'sale'], note: 'A line of text about this item.' })) });
  let [low, high] = [1, 20_000];
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (JSON.stringify(make(middle), null, indent).length <= most) low = middle;
    else high = middle - 1;
  }
  return make(low);
}

const work = mkdtempSync(join(tmpdir(), 'budgets-'));
const backends = join(work, 'backends');
const shop = join(backends, 'shop');
const base = `http://127.0.0.1:${values.port}`;
execFileSync(process.execPath, [packedCli, 'create', shop, '--name', 'Shop', '--preset', 'products', '--port', values.port], { stdio: 'ignore' });
const file = join(shop, 'backend.json');
const definition = JSON.parse(readFileSync(file, 'utf8'));
/** Two bodies in turn, because a page that gets the same text again has nothing to draw. */
const inTurn = (id, most, indent) => ({
  id, type: 'static', method: 'GET', path: `/big/${id}`, body: {}, rotation: 'sequential',
  scenarios: { one: { status: 200, body: rowsUpTo(most, indent, 'one') }, two: { status: 200, body: rowsUpTo(most, indent, 'two') } },
});
/** The routes with large bodies come after the start was measured, because the dashboard reads the whole definition. */
function addLargeRoutes() {
  definition.endpoints.push(
    // The app formats a body and shows it in colours up to a million characters. This is the longest one of that kind.
    inTurn('editor', 1_000_000, 2),
    // More than 1 MB as it is sent, so only its start is drawn.
    inTurn('text', 1_100_000),
  );
  writeFileSync(file, JSON.stringify(definition));
}

const children = [];
let browser;

async function engineStarts() {
  for (let run = 0; run < 7; run += 1) {
    const from = performance.now();
    const child = spawn(process.execPath, [packedCli, 'serve', shop, '--no-mcp'], { stdio: 'ignore' });
    children.push(child);
    for (;;) {
      const good = await fetch(`${base}/__health`).then((answer) => answer.ok, () => false);
      if (good) break;
      if (child.exitCode !== null || performance.now() - from > TIMEOUT) throw new Error('The engine did not start.');
      await new Promise((done) => { setTimeout(done, 5); });
    }
    note('engineStart', performance.now() - from);
    const ended = new Promise((done) => { child.once('exit', done); });
    child.kill('SIGTERM');
    await ended;
  }
}

/** Runs in every page before its own scripts: the long tasks, and the time of the last press or typed letter. */
function watch() {
  const budget = { tasks: [], pressed: 0, answers: 0 };
  window.budget = budget;
  new PerformanceObserver((list) => { for (const entry of list.getEntries()) budget.tasks.push(entry.duration); }).observe({ type: 'longtask', buffered: true });
  // Last response is busy until its call is over.
  new MutationObserver((changes) => { for (const { target, oldValue } of changes) if (oldValue === 'true' && target.getAttribute('aria-busy') === 'false') budget.answers += 1; })
    .observe(document, { subtree: true, attributeFilter: ['aria-busy'], attributeOldValue: true });
  for (const kind of ['click', 'input']) window.addEventListener(kind, () => { budget.pressed = performance.now(); }, { capture: true });
}
/** The time on the clock of the page at the first frame in which `ready` holds. */
const when = async (page, ready, arg) => (await page.waitForFunction(ready, arg, { polling: 'raf', timeout: TIMEOUT })).jsonValue();
/** The longest task since the last call, 0 when none took 50 ms. The observer hears of a task a little after its end. */
async function longest(page) {
  await page.waitForTimeout(250);
  return page.evaluate(() => Math.max(0, ...window.budget.tasks.splice(0)));
}
const pressed = (page) => page.evaluate(() => window.budget.pressed);
const countSays = ([text]) => (document.querySelector('.calls-place .calls-count')?.textContent === text ? performance.now() : false);
const slowDown = async (page) => { await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(values.slow) }); };

/** Opens the dashboard as a person does who used it before, without anything from the browser's cache. */
async function dashboardOpens(context, origin) {
  for (let run = 0; run < 5; run += 1) {
    const page = await context.newPage();
    const network = await context.newCDPSession(page);
    await network.send('Network.enable');
    await network.send('Network.setCacheDisabled', { cacheDisabled: true });
    await slowDown(page);
    let bytes = 0;
    network.on('Network.loadingFinished', (event) => { bytes += event.encodedDataLength; });
    await page.goto(origin);
    note('dashboardStart', await when(page, () => {
      const send = [...document.querySelectorAll('[role="group"][aria-label="Request"] button')].some((button) => button.firstChild?.textContent === 'Send' && !button.disabled);
      return send && document.querySelector('[role="tree"] [role="treeitem"]') !== null ? performance.now() : false;
    }));
    note('dashboardSize', bytes / 1000);
    await page.close();
  }
}

async function engineAnswers() {
  addLargeRoutes();
  for (const end = performance.now() + TIMEOUT; !(await fetch(`${base}/big/text`)).ok; await new Promise((done) => { setTimeout(done, 50); })) if (performance.now() > end) throw new Error('The engine did not read its new routes.');
  for (let run = 0; run < 15; run += 1) {
    const from = performance.now();
    const answer = await fetch(`${base}/big/text`);
    const size = (await answer.arrayBuffer()).byteLength;
    note('bigEngine', performance.now() - from);
    if (answer.status !== 200 || size < 1_000_000) throw new Error(`The large body came with ${String(answer.status)} and ${String(size)} bytes.`);
  }
}

/** Sends a route with a large body some times, and waits until the new body is drawn in the part that `drawn` finds. */
async function lastResponse(page, path, drawn, id) {
  await page.getByRole('tree', { name: 'Routes' }).getByRole('treeitem', { name: new RegExp(`^GET ${path}\\b`) }).click();
  const button = page.getByRole('group', { name: 'Request' }).getByRole('button', { name: 'Send', exact: true });
  // The first send also loads the editor, which is not what this measures.
  for (let run = -1; run < 5; run += 1) {
    await longest(page);
    const before = await page.evaluate((part) => { window.budget.answers = 0; return document.querySelector(part)?.textContent.slice(0, 200) ?? ''; }, drawn);
    await button.click();
    const end = await when(page, ([part, old]) => {
      const text = document.querySelector(part)?.textContent.slice(0, 200) ?? '';
      return window.budget.answers > 0 && text !== '' && text !== old ? performance.now() : false;
    }, [drawn, before]);
    const blocked = await longest(page);
    if (run === -1) continue;
    note(id, end - (await pressed(page)));
    note(`${id}Blocked`, blocked);
  }
}

async function callInTraffic(page) {
  for (let run = 0; run < 3; run += 1) {
    await (await fetch(`${base}/big/text`)).arrayBuffer();
    await page.waitForTimeout(300);
    await longest(page);
    await page.locator('.call-row .call-open').first().click();
    await page.getByRole('region', { name: 'Response body' }).waitFor({ timeout: TIMEOUT });
    note('bigTrafficBlocked', await longest(page));
    note('bigTrafficText', (await page.getByRole('region', { name: 'Response body' }).textContent()).length);
    await page.locator('.call-row .call-open').first().click();
  }
}

async function opensTraffic(page) {
  for (let run = 0; run < 5; run += 1) {
    await openPlace(page, 'Help');
    await page.getByRole('heading', { name: 'Help', level: 1 }).waitFor({ timeout: TIMEOUT });
    await openPlace(page, 'Traffic');
    note('trafficOpen', (await when(page, countSays, [`${String(REPLAYED)} calls`])) - (await pressed(page)));
  }
}

/** Sends calls as an app would, some at a time, and waits until Traffic has counted `total`. */
async function send(page, count, total) {
  let left = count;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (left > 0) {
      left -= 1;
      await (await fetch(`${base}/products/${String((left % PRODUCTS) + 1)}`)).arrayBuffer();
    }
  }));
  await when(page, countSays, [`${total.toLocaleString('en')} calls`]);
}

/** Scrolls from the top to the end in steps of most of a view, looks at each frame, and comes back. */
const scrolls = (page) => page.evaluate(async () => {
  const list = document.querySelector('.calls-body');
  let box = list;
  while (box !== null && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  let [rows, gaps] = [0, 0];
  const end = box.scrollHeight - box.clientHeight;
  for (let step = 0; step <= 150; step += 1) {
    box.scrollTop = step < 100 ? step * box.clientHeight * 0.9 : ((step - 100) / 50) * end;
    await new Promise(requestAnimationFrame);
    const drawn = [...document.querySelectorAll('.call-row')].map((row) => row.getBoundingClientRect());
    rows = Math.max(rows, drawn.length);
    const view = box.getBoundingClientRect();
    const middle = (view.top + view.bottom) / 2;
    if (!drawn.some((row) => row.top <= middle && row.bottom >= middle)) gaps += 1;
  }
  box.scrollTop = 0;
  await new Promise(requestAnimationFrame);
  return { rows, gaps };
});

async function filters(page) {
  const search = page.getByRole('searchbox');
  for (const id of [3, 4, 5, 6, 7]) {
    await longest(page);
    await search.fill(`products/${String(id)}`);
    // The list is filtered a moment after the letters show, so this waits for the number of calls that are left.
    note('trafficFilter', (await when(page, countSays, [`${String(ROWS / PRODUCTS)} of ${ROWS.toLocaleString('en')} calls`])) - (await pressed(page)));
    note('trafficFilterBlocked', await longest(page));
    await search.fill('');
    await when(page, countSays, [`${ROWS.toLocaleString('en')} calls`]);
  }
}

const started = performance.now();
try {
  await engineStarts();
  const web = await startWeb(backends, process.env, packedCli);
  children.push(web.child);
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(watch);
  const first = await context.newPage();
  await signIn(first, web.origin, web.code);
  const row = first.getByRole('listitem', { name: 'Shop', exact: true });
  await row.getByRole('button', { name: 'Start', exact: true }).click();
  await row.getByRole('button', { name: 'Stop', exact: true }).waitFor({ timeout: TIMEOUT });
  await first.getByRole('button', { name: 'Open Shop', exact: true }).click();
  await first.getByRole('tree', { name: 'Routes' }).getByRole('treeitem').first().waitFor({ timeout: TIMEOUT });
  await first.close();

  await dashboardOpens(context, web.origin);
  await engineAnswers();

  const page = await context.newPage();
  await slowDown(page);
  await page.goto(web.origin);
  await lastResponse(page, '/big/editor', '.md-response .view-lines', 'bigEditor');
  await lastResponse(page, '/big/text', '.md-response .md-body-text', 'bigText');

  for (let sent = 0; sent < REPLAYED; sent += 1) await (await fetch(`${base}/products`)).arrayBuffer();
  await opensTraffic(page);
  await callInTraffic(page);
  await longest(page);
  await send(page, ROWS, ROWS);
  note('trafficArrive', await longest(page));
  for (let run = 0; run < 3; run += 1) {
    const { rows, gaps } = await scrolls(page);
    note('trafficRows', rows);
    note('trafficGaps', gaps);
    note('trafficScroll', await longest(page));
  }
  await filters(page);
  for (let run = 0; run < 3; run += 1) {
    await longest(page);
    await send(page, 100, ROWS);
    note('trafficLive', await longest(page));
  }
} finally {
  await browser?.close();
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  rmSync(work, { recursive: true, force: true });
}

const { failed, results } = judge(BUDGETS, measured);
const report = table(results);
console.log(report);
console.log(`Measured in ${String(Math.round((performance.now() - started) / 1000))} s.`);
if (values.out !== undefined) writeFileSync(values.out, `${JSON.stringify({ failed, results }, null, 2)}\n`);
if (process.env.GITHUB_STEP_SUMMARY !== undefined) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Performance budgets\n\n${report}\n`);
if (failed.length > 0) {
  console.error(`K3-AC-1 fails:\n${failed.join('\n')}`);
  process.exitCode = 1;
} else console.log('K3-AC-1 holds: everything is within its budget.');
