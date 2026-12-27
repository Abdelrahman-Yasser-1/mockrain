// The walks through Traffic and History that only a real browser and the real engine can prove (spec T17.W4).
// `design-shots.mjs` runs them after its pictures and after the walks through a route.
import { openPlace } from './web-session.mjs';

const TIMEOUT = 10_000;
const table = (page, name) => page.getByRole('table', { name, exact: true });
const rowsOf = (page, name) => table(page, name).locator('.call-row');
const texts = (page, name, column) => rowsOf(page, name).locator(`.call-${column}`).allInnerTexts();

/** Waits until Traffic has its whole log. The first 20 calls show at once and the others a moment later. */
export async function logArrived(page) {
  const count = page.locator('.calls-place .calls-count');
  for (let before = null, tries = 0; tries < 40; tries += 1) {
    const now = await count.innerText({ timeout: TIMEOUT });
    if (now === before) return;
    before = now;
    await page.waitForTimeout(400);
  }
  throw new Error('the log of Traffic never came to rest.');
}

/** A send from Requests, one from a route and a draft test are the three newest rows of History, with their sources. */
async function threeSources(page) {
  await openPlace(page, 'Requests');
  await page.getByRole('tree', { name: 'Saved requests' }).getByRole('treeitem', { name: /List products/ }).first().click({ timeout: TIMEOUT });
  await page.getByRole('button', { name: 'Send', exact: true }).first().click({ timeout: TIMEOUT });
  await page.getByRole('region', { name: 'Response' }).getByText(/^200/).first().waitFor({ timeout: TIMEOUT });
  await openPlace(page, 'Routes');
  await page.getByRole('tree', { name: 'Routes' }).getByRole('treeitem', { name: /^GET \/app-config\b/ }).click({ timeout: TIMEOUT });
  await page.getByRole('group', { name: 'Request' }).getByRole('button', { name: 'Send', exact: true }).click({ timeout: TIMEOUT });
  const last = page.getByRole('region', { name: 'Last response' });
  await last.getByText(/^200 OK/).first().waitFor({ timeout: TIMEOUT });
  await page.getByRole('tab', { name: /^Mock response/ }).click({ timeout: TIMEOUT });
  // The walk before this one can have left a draft that is not valid.
  const reset = page.getByRole('button', { name: 'Reset', exact: true });
  if (await reset.isEnabled()) await reset.click({ timeout: TIMEOUT });
  const test = page.getByRole('button', { name: 'Test draft', exact: true });
  await test.click({ timeout: TIMEOUT });
  await last.getByText(/draft/i).first().waitFor({ timeout: TIMEOUT });
  await openPlace(page, 'History');
  // History opens with the rows that the route's page read before the last send, until its own reading is there. So wait
  // for these three, and not for the first row.
  let sources = [];
  for (const end = Date.now() + TIMEOUT; Date.now() < end; await page.waitForTimeout(100)) {
    sources = (await texts(page, 'Sent requests', 'source')).slice(0, 3);
    if (sources.join() === 'Draft test,Route,Requests') return;
  }
  throw new Error(`the sources are ${sources.join(', ')}.`);
}

/** Clear traffic takes every row of Traffic, also after another place was open, and none of History. */
async function clearKeepsHistory(page) {
  const before = await texts(page, 'Sent requests', 'request');
  await openPlace(page, 'Traffic');
  await rowsOf(page, 'Requests').first().waitFor({ timeout: TIMEOUT });
  await logArrived(page);
  await page.getByRole('button', { name: 'Clear traffic', exact: true }).click({ timeout: TIMEOUT });
  await page.getByText('No calls yet.').waitFor({ timeout: TIMEOUT });
  await openPlace(page, 'History');
  await rowsOf(page, 'Sent requests').first().waitFor({ timeout: TIMEOUT });
  const after = await texts(page, 'Sent requests', 'request');
  if (before.length === 0 || before.join() !== after.join()) throw new Error(`History had ${String(before.length)} rows and has ${String(after.length)}.`);
  await openPlace(page, 'Traffic');
  // The engine has sent its whole log again by then.
  await page.getByText('Live', { exact: true }).waitFor({ timeout: TIMEOUT });
  await page.waitForTimeout(500);
  await page.getByText('No calls yet.').waitFor({ timeout: TIMEOUT });
}

/** An open row keeps its place on the screen and the focus while calls arrive above it. */
async function openRowStays(page, base) {
  const call = async (path, count) => { for (let index = 0; index < count; index += 1) await fetch(`${base}${path}`); };
  await call('/products', 40);
  const row = rowsOf(page, 'Requests').nth(12);
  await row.waitFor({ timeout: TIMEOUT });
  const key = await row.getAttribute('data-key');
  await row.locator('.call-open').click({ timeout: TIMEOUT });
  const open = page.locator(`[data-key="${key}"]`);
  await page.getByRole('region', { name: 'Request detail' }).waitFor({ timeout: TIMEOUT });
  await page.waitForTimeout(200);
  const before = (await open.boundingBox())?.y ?? -1;
  await call('/app-config', 60);
  await page.getByText('100 calls', { exact: true }).waitFor({ timeout: TIMEOUT });
  const state = await open.evaluate((element) => ({ y: element.getBoundingClientRect().y, focus: element.contains(document.activeElement), open: element.dataset.open }));
  if (state.open !== 'true') throw new Error('the row closed.');
  if (Math.abs(state.y - before) > 1) throw new Error(`the row moved ${String(Math.round(state.y - before))} px.`);
  if (!state.focus) throw new Error('the row lost the focus.');
}

const WALKS = [
  ['W4-AC-1', 'a send from Requests, one from a route and a draft test are three rows with their sources', threeSources],
  ['W4-AC-2', 'Clear traffic keeps History, and the rows stay away', clearKeepsHistory],
  ['W4-AC-3', 'an open row keeps its place and the focus while 60 calls arrive', openRowStays],
];

/** Runs each walk in the open backend, whose own address is `base`. Returns what failed, as text. */
export async function walkCalls(page, base) {
  const failed = [];
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [id, what, walk] of WALKS) {
    try {
      await walk(page, base);
      console.log(`${id} holds: ${what}.`);
    } catch (failure) {
      failed.push(`${id} fails, ${what}: ${failure instanceof Error ? failure.message.split('\n')[0] : String(failure)}`);
    }
  }
  return failed;
}
