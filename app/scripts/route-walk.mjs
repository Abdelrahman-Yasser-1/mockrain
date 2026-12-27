// The walks through a route that only a real browser can prove (spec T17.W3c). `design-shots.mjs` runs them after its
// pictures, because their requests would show in the pictures of Traffic.
const TIMEOUT = 10_000;
const response = (page) => page.getByRole('region', { name: 'Last response' });

async function openRoute(page, name) {
  await page.getByRole('tree', { name: 'Routes' }).getByRole('treeitem', { name }).click({ timeout: TIMEOUT });
}
async function send(page, status) {
  await page.getByRole('group', { name: 'Request' }).getByRole('button', { name: 'Send', exact: true }).click({ timeout: TIMEOUT });
  await response(page).getByText(status).first().waitFor({ timeout: TIMEOUT });
}
/** Chooses the active response and waits until the app says it is saved. */
async function choose(page, name) {
  await page.getByRole('radiogroup', { name: 'Active response' }).getByRole('radio', { name: new RegExp(name) }).click({ timeout: TIMEOUT });
  await page.getByText(new RegExp(`: your app gets ${name}\\.$`)).first().waitFor({ timeout: TIMEOUT });
}

/** Send, pick Server error, send again: the person sees 500 on the same screen. */
async function serverError(page) {
  await openRoute(page, /^GET \/products\b(?!\/)/);
  await send(page, /^200 OK/);
  await choose(page, 'Server error');
  await send(page, /^500 Internal Server Error/);
  if (!(await page.getByRole('radio', { name: /Server error/ }).isVisible())) throw new Error('Active response left the screen.');
  await choose(page, 'Normal');
  await send(page, /^200 OK/);
}

/** Send right after a choice, while the backend is slow to save it: the call waits and gets the chosen response. */
async function quickSend(page) {
  await openRoute(page, /^GET \/products\b(?!\/)/);
  const slow = async (route) => {
    await new Promise((done) => { setTimeout(done, 400); });
    await route.continue();
  };
  const changes = (url) => /\/scenarios\/|\/definition$/.test(url.pathname);
  await page.route(changes, slow);
  try {
    await page.getByRole('radiogroup', { name: 'Active response' }).getByRole('radio', { name: /Server error/ }).click({ timeout: TIMEOUT });
    await send(page, /^500 Internal Server Error/);
  } finally {
    await page.unroute(changes, slow);
  }
  await choose(page, 'Normal');
  await send(page, /^200 OK/);
}

/** "Make this route fail once" is two clicks, and the call after it works again. */
async function failOnce(page) {
  await page.getByRole('button', { name: 'New response', exact: true }).click({ timeout: TIMEOUT });
  await page.getByRole('menuitem', { name: /^Fail once/ }).click({ timeout: TIMEOUT });
  await page.getByRole('radiogroup', { name: 'Active response' }).locator('input:checked').and(page.getByRole('radio', { name: /failOnce|Fail once/i })).waitFor({ timeout: TIMEOUT });
  await send(page, /^500 Internal Server Error/);
  await send(page, /^200 OK/);
}

/** Broken JSON: the place of the mistake is in view, and nothing can be saved. */
async function brokenJson(page) {
  await openRoute(page, /^GET \/app-config\b/);
  await page.getByRole('tab', { name: /^Mock response/ }).click({ timeout: TIMEOUT });
  const editor = page.getByRole('group', { name: 'Mock response' }).locator('.monaco-editor').first();
  await editor.click({ timeout: TIMEOUT });
  await page.keyboard.press('ControlOrMeta+A');
  // One line without brackets, because the editor indents lines and closes brackets by itself.
  await page.keyboard.insertText('nope');
  const state = page.getByRole('status', { name: 'State of this response' });
  await state.getByText(/^Invalid JSON: line 1, column 1\./).waitFor({ timeout: TIMEOUT });
  const box = await state.boundingBox();
  const seen = await state.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(left + Math.min(width / 2, 40), top + height / 2));
  });
  if (box === null || !seen) throw new Error('The message is there, but it is not in view.');
  if (!(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled())) throw new Error('Save can be pressed.');
}

/** In one column the last response is below the view. Its tabs must not pull the page down when a taller view opens. */
async function narrow(page) {
  await openRoute(page, /^GET \/products\b(?!\/)/);
  await page.setViewportSize({ width: 800, height: 600 });
  await page.getByRole('tab', { name: /^Params/ }).click({ timeout: TIMEOUT });
  const settings = page.getByRole('tab', { name: /^Settings/ });
  const place = async () => (await settings.boundingBox())?.y ?? -1;
  const before = await place();
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 24);
  await page.waitForTimeout(300);
  if ((await place()) >= before) throw new Error('the page did not scroll, so this walk shows nothing.');
  await settings.click({ timeout: TIMEOUT });
  await page.getByRole('group', { name: 'Address' }).waitFor({ timeout: TIMEOUT });
  await page.waitForTimeout(300);
  const top = await place();
  if (top < 0) throw new Error(`the view opened ${String(Math.round(-top))} px too low.`);
}

/** A delay set in Simulate shows in the status bar, and the next call takes at least that long. */
async function delayed(page) {
  const place = (name) => page.getByRole('navigation', { name: 'Places' }).getByRole('button', { name, exact: true }).click({ timeout: TIMEOUT });
  const pick = async (name, shows) => {
    await place('Simulate');
    await page.getByRole('radiogroup', { name: 'Delay before each answer' }).getByRole('radio', { name, exact: true }).click({ timeout: TIMEOUT });
    await page.getByRole('contentinfo', { name: 'Status' }).getByRole('button', { name: shows, exact: true }).waitFor({ timeout: TIMEOUT });
  };
  await pick('1500 ms', '1500 ms delay');
  await page.getByRole('region', { name: 'Check the effect' }).getByRole('button', { name: 'Open Routes', exact: true }).click({ timeout: TIMEOUT });
  await openRoute(page, /^GET \/products\b(?!\/)/);
  const from = Date.now();
  await page.getByRole('group', { name: 'Request' }).getByRole('button', { name: 'Send', exact: true }).click({ timeout: TIMEOUT });
  const time = response(page).getByText(/^(1[5-9]|[2-9]\d)\d\d ms$/).first();
  await time.waitFor({ timeout: TIMEOUT });
  if (Date.now() - from < 1500) throw new Error('the call came back before the delay was over.');
  await pick('No delay', 'No delay');
  await place('Routes');
}

const WALKS = [
  ['W3c-AC-1', 'send, Server error, send again shows 500 on the same screen', serverError],
  ['W9', 'a Send right after a choice gets the chosen response', quickSend],
  ['W3c', 'a route fails once after two clicks', failOnce],
  ['W3c-AC-2', 'broken JSON says where it breaks and cannot be saved', brokenJson],
  ['W5-AC-1', 'a delay of 1500 ms shows in the status bar and in the time of the next call', delayed],
  ['W3c', 'in a narrow window a view opens at its start', narrow],
];

/** Runs each walk in Routes of the open backend. Returns what failed, as text. */
export async function walkRoutes(page) {
  const failed = [];
  for (const [id, what, walk] of WALKS) {
    try {
      await walk(page);
      console.log(`${id} holds: ${what}.`);
    } catch (failure) {
      failed.push(`${id} fails, ${what}: ${failure instanceof Error ? failure.message.split('\n')[0] : String(failure)}`);
    }
  }
  return failed;
}
