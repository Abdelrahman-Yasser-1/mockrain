// The walks through Data, Content and Requests that only a real browser can prove (spec T17.W6). `design-shots.mjs` runs
// them last, because they add tables and saved requests.
import { logArrived } from './calls-walk.mjs';
import { openPlace } from './web-session.mjs';

const TIMEOUT = 10_000;
/** More tables, with longer names, than a row of 800 px holds. */
const TABLES = Array.from({ length: 14 }, (_, index) => `customer_delivery_addresses_${String(index + 1)}`);

/** Throws unless the whole name of a button is inside the window and drawn without being cut. */
async function readable(button, name) {
  const state = await button.evaluate((element) => {
    const parts = [element, ...element.querySelectorAll('*')].filter((part) => part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).overflowX !== 'visible');
    const box = element.getBoundingClientRect();
    return { text: element.textContent, cut: parts.length > 0, inside: box.width > 0 && box.left >= 0 && box.right <= window.innerWidth + 0.5 && box.top >= 0 && box.bottom <= window.innerHeight };
  });
  if (state.cut) throw new Error(`the name ${name} is cut.`);
  if (!state.inside) throw new Error(`the section ${name} is outside the window.`);
}

/** Opens each section of a place by its name, and checks that the name of the open one can be read. */
async function openEach(page, place, list) {
  await openPlace(page, place);
  const sections = page.getByRole('navigation', { name: list });
  await sections.getByRole('button').first().waitFor({ timeout: TIMEOUT });
  const buttons = sections.locator('button.content-section');
  const names = await buttons.allInnerTexts();
  for (const [index, text] of names.entries()) {
    const button = buttons.nth(index);
    const name = text.replace(/\s+/g, ' ').trim();
    await button.click({ timeout: TIMEOUT });
    await page.waitForFunction((element) => element.getAttribute('aria-current') === 'page', await button.elementHandle(), { timeout: TIMEOUT });
    await readable(button, name);
  }
  return names.length;
}

/** W6-AC-2: every section of the three places opens at 800 × 600, and its name can be read. */
async function everySection(page) {
  const { csrf } = await page.evaluate(async () => (await fetch('/__session')).json());
  for (const name of TABLES) {
    const status = await page.evaluate(
      async ([token, body]) => (await fetch('/__admin/b/shop/collections', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': token }, body })).status,
      [csrf, JSON.stringify({ name, fields: [{ name: 'city', type: 'string' }] })],
    );
    if (status >= 300) throw new Error(`the table ${name} got ${String(status)}.`);
  }
  await page.reload();
  await page.setViewportSize({ width: 800, height: 600 });
  const data = await openEach(page, 'Data', 'Data sections');
  if (data < TABLES.length + 2) throw new Error(`Data has ${String(data)} sections.`);
  const content = await openEach(page, 'Content', 'Content sections');
  if (content !== 4) throw new Error(`Content has ${String(content)} sections.`);
  await openPlace(page, 'Settings');
  const settings = page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button');
  await settings.first().waitFor({ timeout: TIMEOUT });
  // Settings has few sections, so all of them are in view at once (T17.W9).
  for (const button of await settings.all()) await readable(button, (await button.innerText()).trim());
  await openPlace(page, 'Requests');
  const toggle = page.getByRole('button', { name: 'Saved requests', exact: true });
  await readable(toggle, 'Saved requests');
  await toggle.click({ timeout: TIMEOUT });
  const list = page.getByRole('complementary', { name: 'Saved requests' });
  for (const [name, shows] of [['Environments', { role: 'navigation', name: 'Environment list' }], ['Collections', { role: 'tree', name: 'Saved requests' }]]) {
    // The input of a radio lies unseen over its label.
    const section = list.getByRole('radio', { name, exact: true });
    await section.click({ timeout: TIMEOUT, force: true });
    await list.getByRole(shows.role, { name: shows.name }).waitFor({ timeout: TIMEOUT });
    await readable(section.locator('xpath=..'), name);
  }
}

const url = (page) => page.getByRole('textbox', { name: 'URL' });

/** "Open in Requests" from Traffic, from History and from a route, "Save as request" and "Save as response" each arrive. */
async function waysIn(page, base) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openPlace(page, 'Traffic');
  // The walks before this one leave a long list with an open row, which keeps new calls out of view.
  await logArrived(page);
  const clear = page.getByRole('button', { name: 'Clear traffic', exact: true });
  if (await clear.isEnabled()) await clear.click({ timeout: TIMEOUT });
  await fetch(`${base}/products?limit=3`);
  await page.getByRole('table', { name: 'Requests', exact: true }).getByRole('button', { name: /^GET \/products\?limit=3/ }).first().click({ timeout: TIMEOUT });
  await page.getByRole('button', { name: 'Open in Requests', exact: true }).click({ timeout: TIMEOUT });
  await url(page).waitFor({ timeout: TIMEOUT });
  if (!(await url(page).inputValue()).endsWith('/products?limit=3')) throw new Error(`Traffic opened ${await url(page).inputValue()}.`);
  await page.getByRole('button', { name: 'Send', exact: true }).first().click({ timeout: TIMEOUT });
  await page.getByRole('button', { name: 'Save as response', exact: true }).click({ timeout: TIMEOUT });
  const response = page.getByRole('dialog', { name: 'Save as response' });
  await response.getByLabel('Name of the response').fill('three');
  await response.getByRole('button', { name: 'Save', exact: true }).click({ timeout: TIMEOUT });
  await page.getByRole('dialog', { name: 'Saved as a response' }).getByRole('button', { name: 'Done' }).click({ timeout: TIMEOUT });
  const sent = page.getByRole('table', { name: 'Sent requests', exact: true });
  const openSent = async (action) => {
    await openPlace(page, 'History');
    const row = sent.getByRole('button', { name: /limit=3/ }).first();
    await row.waitFor({ timeout: TIMEOUT });
    if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click({ timeout: TIMEOUT });
    await page.getByRole('region', { name: 'Sent request' }).getByRole('button', { name: action, exact: true }).click({ timeout: TIMEOUT });
    await url(page).waitFor({ timeout: TIMEOUT });
    if (!(await url(page).inputValue()).endsWith('/products?limit=3')) throw new Error(`History opened ${await url(page).inputValue()}.`);
  };
  await openSent('Open in Requests');
  // And from a route, with what was typed into its call (T17.W9).
  await openPlace(page, 'Routes');
  await page.getByRole('tree', { name: 'Routes' }).getByRole('treeitem', { name: /^GET \/products\b(?!\/)/ }).click({ timeout: TIMEOUT });
  await page.getByRole('tab', { name: /^Params/ }).click({ timeout: TIMEOUT });
  await page.getByRole('button', { name: 'Change the path of this call', exact: true }).click({ timeout: TIMEOUT });
  await page.getByRole('textbox', { name: 'Path', exact: true }).fill('/products/7');
  await page.getByRole('button', { name: 'Open in Requests', exact: true }).click({ timeout: TIMEOUT });
  await url(page).waitFor({ timeout: TIMEOUT });
  if (!(await url(page).inputValue()).endsWith('/products/7')) throw new Error(`Routes opened ${await url(page).inputValue()}.`);
  await openSent('Save as request');
  await page.getByRole('dialog', { name: 'Save request' }).waitFor({ timeout: TIMEOUT });
  await page.keyboard.press('Escape');
}

const WALKS = [
  ['W6-ways', 'Open in Requests, Save as request and Save as response arrive in Requests', waysIn],
  ['W6-AC-2', 'every section of Data, Content, Settings and Requests opens at 800 × 600 and its name can be read', everySection],
];

/** Runs each walk in the open backend, whose own address is `base`. Returns what failed, as text. */
export async function walkSections(page, base) {
  const failed = [];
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
