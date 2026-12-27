// The walk from an empty Workspace to a first answer (spec T17.W7, W7-AC-1), which only a real browser and the real
// engine can prove. It has a web dashboard of its own, because the one of the pictures has backends.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { signIn, startWeb } from './web-session.mjs';

const TIMEOUT = 15_000;
const NAME = 'First shop';

/** After the name, three clicks make the backend, start it and show a 200, and the focus is on the next step each time. */
async function firstAnswer(page) {
  let clicks = 0;
  const click = async (button) => { await button.click({ timeout: TIMEOUT }); clicks += 1; };
  const focused = async (button, step) => {
    await button.waitFor({ timeout: TIMEOUT });
    if (!(await button.evaluate((element) => element === document.activeElement))) throw new Error(`the focus is not on ${step}.`);
  };
  await page.getByRole('button', { name: 'New backend', exact: true }).first().click({ timeout: TIMEOUT });
  const dialog = page.getByRole('dialog', { name: 'New backend' });
  await dialog.getByLabel('Name', { exact: true }).fill(NAME, { timeout: TIMEOUT });

  await click(dialog.getByRole('button', { name: 'Create backend', exact: true }));
  const row = page.getByRole('listitem', { name: NAME, exact: true });
  const start = row.getByRole('button', { name: 'Start', exact: true });
  await start.waitFor({ timeout: TIMEOUT });
  await dialog.waitFor({ state: 'detached', timeout: TIMEOUT });
  await focused(start, 'Start');
  await click(start);
  const send = row.getByRole('button', { name: 'Send a sample request', exact: true });
  await focused(send, 'Send a sample request');
  await click(send);
  await row.getByText('200 OK', { exact: true }).waitFor({ timeout: TIMEOUT });
  if (clicks !== 3) throw new Error(`it took ${String(clicks)} clicks.`);
  await focused(row.getByRole('button', { name: `Connect your app to ${NAME}`, exact: true }), 'Connect your app');
  await row.getByRole('button', { name: 'Stop', exact: true }).click({ timeout: TIMEOUT });
  await start.waitFor({ timeout: TIMEOUT });
}

/** Runs the walk in a context of its own and gives back what failed. */
export async function walkWorkspace(browser) {
  const work = mkdtempSync(join(tmpdir(), 'workspace-walk-'));
  const web = await startWeb(work);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const page = await context.newPage();
    await signIn(page, web.origin, web.code);
    await firstAnswer(page);
    console.log('W7-AC-1 holds: three clicks after the name show a 200.');
    return [];
  } catch (failure) {
    return [`W7-AC-1 fails: ${failure instanceof Error ? failure.message : String(failure)}`];
  } finally {
    await context.close();
    web.child.kill('SIGTERM');
    rmSync(work, { recursive: true, force: true });
  }
}
