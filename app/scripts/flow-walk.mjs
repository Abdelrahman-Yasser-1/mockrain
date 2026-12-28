// One walk from an empty Workspace to a backend that comes back after a restart (spec T17.K3, K3-AC-6), as a person does
// it in the web dashboard with the real engine. It has a dashboard of its own, which it closes and opens again.
//
// The desktop window shows the same pages, but nothing here proves that window: macOS has no WebDriver for its web view.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { cli, openPlace, signIn, startWeb } from './web-session.mjs';

const TIMEOUT = 10_000;
const NAME = 'Corner shop';
const PATH = '/opening-hours';
/** The person that the sample backend starts with. */
const PERSON = 'sam';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const shows = (scope, text) => scope.getByText(text).first().waitFor({ timeout: TIMEOUT });
const lastResponse = (page) => page.getByRole('region', { name: 'Last response' });
const backendRow = (page) => page.getByRole('listitem', { name: NAME, exact: true });

async function start(page) {
  await button(backendRow(page), 'Start').click({ timeout: TIMEOUT });
  await button(backendRow(page), 'Stop').waitFor({ timeout: TIMEOUT });
  await button(page, `Open ${NAME}`).click({ timeout: TIMEOUT });
}
async function openRoute(page, name) {
  await openPlace(page, 'Routes');
  await page.getByRole('tree', { name: 'Routes' }).getByRole('treeitem', { name }).click({ timeout: TIMEOUT });
}
async function send(page, status) {
  await button(page.getByRole('group', { name: 'Request' }), 'Send').click({ timeout: TIMEOUT });
  await shows(lastResponse(page), status);
}
/** The JSON that Last response shows. The editor draws only the lines in view, so this is its text for screen readers. */
const body = async (page) => JSON.parse(await lastResponse(page).locator('textarea[aria-label="Response body"]').inputValue({ timeout: TIMEOUT }));
async function actAs(page, person) {
  // Last response has Headers as well, and it comes later on the page.
  await page.getByRole('tab', { name: /^Headers/ }).first().click({ timeout: TIMEOUT });
  await page.getByLabel('Act as', { exact: true }).selectOption({ label: person }, { timeout: TIMEOUT });
  await shows(page, `Signed in as ${person}`);
}
const callRows = (page, name) => page.getByRole('table', { name, exact: true }).locator('.call-row');
const newest = async (page, name) => (await callRows(page, name).first().innerText({ timeout: TIMEOUT })).replaceAll(/\s+/g, ' ');

/** Saves one of the exports of Routes and gives back where the file is. */
async function exported(page, name, work) {
  await openPlace(page, 'Routes');
  await button(page, 'More route actions').click({ timeout: TIMEOUT });
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: TIMEOUT }), page.getByRole('menuitem', { name }).click({ timeout: TIMEOUT })]);
  const file = join(work, download.suggestedFilename());
  await download.saveAs(file);
  return file;
}

const STEPS = [
  ['create a backend', async ({ page }) => {
    await button(page, 'New backend').first().click({ timeout: TIMEOUT });
    const dialog = page.getByRole('dialog', { name: 'New backend' });
    await dialog.getByLabel('Name', { exact: true }).fill(NAME, { timeout: TIMEOUT });
    await dialog.getByRole('radio', { name: /^Shop API demo/ }).check({ timeout: TIMEOUT });
    await button(dialog, 'Create backend').click({ timeout: TIMEOUT });
    await dialog.waitFor({ state: 'detached', timeout: TIMEOUT });
    await start(page);
  }],
  ['add a route', async ({ page }) => {
    await openPlace(page, 'Routes');
    await button(page, 'New route').first().click({ timeout: TIMEOUT });
    const form = page.getByRole('form', { name: 'New route' });
    await form.getByRole('radio', { name: 'Fixed response', exact: true }).check({ timeout: TIMEOUT });
    await form.getByRole('textbox', { name: /^Path/ }).fill(PATH, { timeout: TIMEOUT });
    await button(form, 'Add route').click({ timeout: TIMEOUT });
    await page.getByRole('tree', { name: 'Routes' }).getByRole('treeitem', { name: new RegExp(`^GET ${PATH}\\b`) }).waitFor({ timeout: TIMEOUT });
  }],
  ['send it', async ({ page }) => {
    await openRoute(page, new RegExp(`^GET ${PATH}\\b`));
    await send(page, /^200 OK/);
  }],
  ['make it fail', async ({ page }) => {
    await page.getByRole('radiogroup', { name: 'Active response' }).getByRole('radio', { name: /Server error/ }).click({ timeout: TIMEOUT });
    await send(page, /^500 Internal Server Error/);
  }],
  ['see the call in Traffic', async ({ page }) => {
    await openPlace(page, 'Traffic');
    await callRows(page, 'Requests').first().waitFor({ timeout: TIMEOUT });
    const row = await newest(page, 'Requests');
    if (!row.includes(PATH) || !row.includes('500')) throw new Error(`the newest call is "${row}".`);
  }],
  ['sign in as a person of the backend', async ({ page }) => {
    await openRoute(page, /^POST \/auth\/login\b/);
    await send(page, /^200 OK/);
    const { username, accessToken } = await body(page);
    if (username !== PERSON || typeof accessToken !== 'string') throw new Error('the answer has no person with a token.');
    await openRoute(page, /^GET \/auth\/me\b/);
    await send(page, /^401 Unauthorized/);
    await actAs(page, PERSON);
    await send(page, /^200 OK/);
    if ((await body(page)).username !== PERSON) throw new Error('the backend answers another person.');
  }],
  ['place an order as that person', async (state) => {
    const { page } = state;
    await openRoute(page, /^POST \/orders\b(?!\/)/);
    await actAs(page, PERSON);
    await page.getByRole('tab', { name: /^Body/ }).first().click({ timeout: TIMEOUT });
    await button(page, '+ Add a body').click({ timeout: TIMEOUT });
    // The button is gone then, and the editor has the focus.
    await page.waitForFunction(() => document.activeElement?.closest('.monaco-editor') != null, undefined, { timeout: TIMEOUT });
    await page.keyboard.press('ControlOrMeta+A');
    // A bracket that is typed over a selection goes around it, so the example goes first. Then key by key, because the
    // editor closes brackets and quotes by itself and a person types over them.
    await page.keyboard.press('Backspace');
    await page.keyboard.type(JSON.stringify({ productId: 7, quantity: 3 }));
    await send(page, /^201 Created/);
    state.order = await body(page);
    if (state.order.productId !== 7 || state.order.quantity !== 3) throw new Error('the order is not the one that was typed.');
  }],
  ['export', async ({ page, work }) => {
    const openapi = JSON.parse(readFileSync(await exported(page, /^Export OpenAPI/, work), 'utf8'));
    if (!Object.keys(openapi.paths).some((path) => path.endsWith(PATH))) throw new Error('the OpenAPI file does not have the new route.');
    const archive = await exported(page, /^Export backend archive/, work);
    const copy = join(work, 'copy');
    execFileSync(process.execPath, [cli, 'snapshot', 'import', archive, copy], { stdio: 'pipe' });
    if (!JSON.parse(readFileSync(join(copy, 'backend.json'), 'utf8')).endpoints.some(({ path }) => path === PATH)) throw new Error('a backend made from the archive does not have the new route.');
  }],
  ['stop, close the dashboard and start again', async (state) => {
    const { page } = state;
    await openPlace(page, 'History');
    await callRows(page, 'Sent requests').first().waitFor({ timeout: TIMEOUT });
    state.sent = await newest(page, 'Sent requests');
    await openPlace(page, 'Workspace');
    await button(backendRow(page), 'Stop').click({ timeout: TIMEOUT });
    await button(backendRow(page), 'Start').waitFor({ timeout: TIMEOUT });
    await state.restart();
    await signIn(page, state.web.origin, state.web.code);
    await start(page);
  }],
  ['find the route, the order, the person and History again', async ({ page, order, sent }) => {
    await openRoute(page, new RegExp(`^GET ${PATH}\\b`));
    // The active response belongs to the running backend, so the route is back at Normal.
    await send(page, /^200 OK/);
    await openRoute(page, /^GET \/orders\b(?!\/)/);
    await actAs(page, PERSON);
    await send(page, /^200 OK/);
    if (!JSON.stringify(await body(page)).includes(JSON.stringify(order))) throw new Error('the order is gone.');
    await openPlace(page, 'History');
    await callRows(page, 'Sent requests').nth(2).waitFor({ timeout: TIMEOUT });
    const rows = (await callRows(page, 'Sent requests').allInnerTexts()).map((row) => row.replaceAll(/\s+/g, ' '));
    if (!rows.slice(2).includes(sent)) throw new Error(`History lost "${sent}". It has: ${rows.join(' | ')}`);
  }],
  ['see that Traffic starts empty', async ({ page }) => {
    // Traffic is the log of the running backend and is kept in its memory only, so it has the two calls since the start.
    await openPlace(page, 'Traffic');
    await shows(page, /^2 calls$/);
  }],
];

/** Runs the walk and gives back what failed. */
export async function walkFlow(browser) {
  const work = mkdtempSync(join(tmpdir(), 'flow-walk-'));
  const backends = join(work, 'backends');
  const state = {
    work,
    web: await startWeb(backends),
    restart: async () => {
      const ended = new Promise((done) => { state.web.child.once('exit', done); });
      state.web.child.kill('SIGTERM');
      await ended;
      state.web = await startWeb(backends);
    },
  };
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  let doing = 'sign in to the dashboard';
  try {
    state.page = await context.newPage();
    await signIn(state.page, state.web.origin, state.web.code);
    for (const [name, step] of STEPS) {
      doing = name;
      await step(state);
    }
    console.log('K3-AC-6 holds: a backend was made, used, exported and stopped, and its routes, data, people and History came back.');
    return [];
  } catch (failure) {
    await state.page?.screenshot({ path: process.env.WALK_PICTURE }).catch(() => undefined);
    return [`K3-AC-6 fails at "${doing}": ${failure instanceof Error ? failure.message : String(failure)}`];
  } finally {
    await context.close();
    state.web.child.kill('SIGTERM');
    rmSync(work, { recursive: true, force: true });
  }
}
