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
const choose = (page, name) => page.getByRole('radiogroup', { name: 'Active response' }).getByRole('radio', { name }).click({ timeout: TIMEOUT });

/** Send, pick Server error, send again: the person sees 500 on the same screen. */
async function serverError(page) {
  await openRoute(page, /^GET \/products\b(?!\/)/);
  await send(page, /^200 OK/);
  await choose(page, /Server error/);
  await send(page, /^500 Internal Server Error/);
  if (!(await page.getByRole('radio', { name: /Server error/ }).isVisible())) throw new Error('Active response left the screen.');
  await choose(page, /Normal/);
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

const WALKS = [
  ['W3c-AC-1', 'send, Server error, send again shows 500 on the same screen', serverError],
  ['W3c', 'a route fails once after two clicks', failOnce],
  ['W3c-AC-2', 'broken JSON says where it breaks and cannot be saved', brokenJson],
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
