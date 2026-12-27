// The main flows with the keyboard only (spec T17.W9): nothing here clicks. `design-shots.mjs` runs it after the other
// walks through Routes and Traffic. On the way every stop of Tab must be in the window and must show the focus.
import { openPlace } from './web-session.mjs';

const TIMEOUT = 10_000;
const MOST_TABS = 60;

/** What has the focus: its role and name as a person hears them, and whether it can be seen that it has the focus. */
const focused = (page) => page.evaluate(() => {
  const element = document.activeElement;
  if (element === null || element === document.body) return null;
  const box = element.getBoundingClientRect();
  const marked = (node, style = getComputedStyle(node)) => style.boxShadow !== 'none' || (style.outlineStyle !== 'none' && style.outlineWidth !== '0px');
  // The input of a radio or a search lies in a box or under a label, and that has the ring. A row has it on `::after`.
  const near = [element, element.parentElement, element.nextElementSibling, element.parentElement?.parentElement].filter((node) => node !== null && node !== undefined);
  const labelled = element.getAttribute('aria-labelledby')?.split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
  const name = element.getAttribute('aria-label') ?? labelled ?? (element.labels?.length ? element.labels[0].textContent : element.textContent);
  return {
    role: element.getAttribute('role') ?? (element.matches('input[type="radio"]') ? 'radio' : element.tagName.toLowerCase()),
    name: (name ?? '').replace(/\s+/g, ' ').trim(),
    seen: box.width > 0 && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth,
    marked: near.some((node) => marked(node)) || marked(element, getComputedStyle(element, '::after')),
  };
});

/** Presses Tab until the wanted part has the focus. Throws when a stop is lost, outside the window or has no ring. */
async function tabTo(page, role, name) {
  for (let presses = 0; presses < MOST_TABS; presses += 1) {
    await page.keyboard.press('Tab');
    const at = await focused(page);
    // From the last part of a page the focus goes to the browser and comes back to the first.
    if (at === null) continue;
    const what = `${at.role} "${at.name.slice(0, 60)}"`;
    if (!at.seen) throw new Error(`${what} has the focus outside the window.`);
    if (!at.marked) throw new Error(`${what} does not show that it has the focus.`);
    if (at.role === role && name.test(at.name)) return;
  }
  throw new Error(`${String(MOST_TABS)} presses of Tab did not reach the ${role} ${String(name)}.`);
}

async function stands(page, role, name, after) {
  await page.waitForFunction(() => document.activeElement !== null && document.activeElement !== document.body, null, { timeout: TIMEOUT }).catch(() => { throw new Error(`the focus is lost after ${after}.`); });
  const at = await focused(page);
  if (at === null || at.role !== role || !name.test(at.name)) throw new Error(`after ${after} the focus is on ${at === null ? 'nothing' : `${at.role} "${at.name.slice(0, 60)}"`}.`);
}

const answer = (page, text) => page.getByRole('region', { name: 'Last response' }).getByText(text).first().waitFor({ timeout: TIMEOUT });

/** Workspace, a backend, a route, another response, Send, the views of the route. */
async function sendsAnError(page) {
  await tabTo(page, 'button', /^More$/);
  await page.keyboard.press('Enter');
  await page.getByRole('menu', { name: 'More' }).waitFor({ timeout: TIMEOUT });
  await stands(page, 'menuitem', /^Workspace/, 'More opened');
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'Workspace', level: 1 }).waitFor({ timeout: TIMEOUT });
  await tabTo(page, 'button', /^Open Shop$/);
  await page.keyboard.press('Enter');
  // A backend opens at the place where it was left.
  await page.getByRole('button', { name: 'Connect', exact: true }).waitFor({ timeout: TIMEOUT });
  await tabTo(page, 'button', /^Routes$/);
  await page.keyboard.press('Enter');
  await page.getByRole('tree', { name: 'Routes' }).waitFor({ timeout: TIMEOUT });
  // Quick open finds the route by a part of its path.
  await page.keyboard.press('ControlOrMeta+K');
  await page.getByRole('dialog', { name: 'Quick open' }).waitFor({ timeout: TIMEOUT });
  await page.keyboard.type('/products');
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Quick open' }).waitFor({ state: 'detached', timeout: TIMEOUT });
  await tabTo(page, 'radio', /Normal/);
  // A walk before this one may have made more responses, so the place of Server error in the row is not known.
  for (let presses = 0; presses < 8 && !/Server error/.test((await focused(page))?.name ?? ''); presses += 1) await page.keyboard.press('ArrowRight');
  await page.getByText(/: your app gets Server error\.$/).first().waitFor({ timeout: TIMEOUT });
  await page.keyboard.press('ControlOrMeta+Enter');
  await answer(page, /^500 Internal Server Error/);
  await tabTo(page, 'radio', /Server error/);
  for (let presses = 0; presses < 8 && !/Normal/.test((await focused(page))?.name ?? ''); presses += 1) await page.keyboard.press('ArrowRight');
  await page.getByText(/: your app gets Normal\.$/).first().waitFor({ timeout: TIMEOUT });
  await tabTo(page, 'tab', /^Params/);
  await page.keyboard.press('ArrowRight');
  await stands(page, 'tab', /^Headers/, 'the right arrow on Params');
}

/** A call in Traffic opens and closes, and Connect gives the focus back. */
async function readsACall(page) {
  await tabTo(page, 'button', /^Traffic$/);
  await page.keyboard.press('Enter');
  await page.getByRole('table', { name: 'Requests', exact: true }).waitFor({ timeout: TIMEOUT });
  await tabTo(page, 'input', /^Filter/);
  await page.keyboard.type('/products');
  await tabTo(page, 'button', /^GET \/products/);
  await page.keyboard.press('Enter');
  await page.getByRole('region', { name: 'Request detail' }).waitFor({ timeout: TIMEOUT });
  await stands(page, 'button', /^GET \/products/, 'a call opened');
  await page.keyboard.press('Enter');
  await page.getByRole('region', { name: 'Request detail' }).waitFor({ state: 'detached', timeout: TIMEOUT });
  await tabTo(page, 'button', /^Connect$/);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: /^Connect to/ });
  await dialog.waitFor({ timeout: TIMEOUT });
  await tabTo(page, 'button', /^Copy base URL$/);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached', timeout: TIMEOUT });
  await stands(page, 'button', /^Connect$/, 'Connect closed');
}

/** The roles and names a screen reader gets: each place has one h1, landmarks, and no control without a name. */
async function spoken(page) {
  for (const place of ['Routes', 'History', 'Traffic', 'Simulate', 'Data', 'Content', 'Requests', 'Help']) {
    await page.getByRole('navigation', { name: 'Places' }).getByRole('button', { name: place, exact: true }).focus({ timeout: TIMEOUT });
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: place, level: 1 }).waitFor({ state: 'attached', timeout: TIMEOUT });
    await page.waitForTimeout(400);
    const tree = await page.locator('body').ariaSnapshot();
    const nameless = tree.split('\n').map((line) => line.trim()).filter((line) => /^- (button|link|textbox|combobox|checkbox|switch|radio|tab|menuitem|treeitem|searchbox|spinbutton)(?: \[[^\]]*\])*:?$/.test(line));
    if (nameless.length > 0) throw new Error(`${place} has a control without a name: ${nameless[0]}`);
    const heads = await page.getByRole('heading', { level: 1 }).count();
    if (heads !== 1) throw new Error(`${place} has ${String(heads)} headings of level 1.`);
    if ((await page.getByRole('main').count()) !== 1) throw new Error(`${place} has no main part.`);
  }
}

/** Every stop of Tab in every place, in the smallest window: it is in view and shows the focus. */
async function stops(page) {
  const wrong = new Set();
  await page.setViewportSize({ width: 800, height: 600 });
  for (const place of ['Routes', 'History', 'Traffic', 'Simulate', 'Data', 'Content', 'Requests', 'Help', 'Settings', 'Agents']) {
    await openPlace(page, place);
    await page.getByRole('heading', { name: place, level: 1 }).waitFor({ state: 'attached', timeout: TIMEOUT });
    await page.waitForTimeout(300);
    let count = 0;
    for (; count < MOST_TABS; count += 1) {
      await page.keyboard.press('Tab');
      const at = await focused(page);
      if (at === null) break;
      if (!at.seen) wrong.add(`${place}: ${at.role} "${at.name.slice(0, 40)}" is outside the window`);
      if (!at.marked) wrong.add(`${place}: ${at.role} "${at.name.slice(0, 40)}" shows no focus`);
    }
    if (count < 3) wrong.add(`${place}: Tab stops only ${String(count)} times`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  if (wrong.size > 0) throw new Error([...wrong].join('; '));
}

const WALKS = [
  ['W9-keys', 'from the Workspace to a 500 and back to Normal, without the mouse', sendsAnError],
  ['W9-calls', 'a call opens and closes, and Connect gives the focus back, without the mouse', readsACall],
  ['W9-stops', 'every stop of Tab at 800 × 600 is in view and shows the focus', stops],
  ['W9-spoken', 'every place has one main heading, and every control has a name', spoken],
];

/** Runs each walk in the open backend. Returns what failed, as text. */
export async function walkKeyboard(page) {
  const failed = [];
  for (const [id, what, walk] of WALKS) {
    try {
      await walk(page);
      console.log(`${id} holds: ${what}.`);
    } catch (failure) {
      failed.push(`${id} fails, ${what}: ${failure instanceof Error ? failure.message.split('\n').slice(0, 3).join(' ') : String(failure)}`);
    }
  }
  return failed;
}
