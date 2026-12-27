// The walk of a viewer on a team server (spec T17.W9). It has a server of its own. The browser learns only at the
// sign-in that it is on a team server, so only a real sign-in can prove that the app knows it.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { cli, openPlace } from './web-session.mjs';

const TIMEOUT = 15_000;
const PASSWORD = 'correct horse battery';
const OWNER = 'owner@example.com';
const VIEWER = 'viewer@example.com';

/** Starts the team server on a free port and resolves with its address. */
function startTeam(work) {
  const child = spawn(process.execPath, [cli, 'server', '--data-dir', join(work, 'data'), '--backends-dir', join(work, 'backends'), '--port', '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((done, fail) => {
    let text = '';
    const timer = setTimeout(() => { child.kill('SIGTERM'); fail(new Error(`the team server did not start: ${text}`)); }, 30_000);
    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      text += chunk;
      const port = /127\.0\.0\.1:(\d+)|"port":(\d+)|:(\d{4,5})\b/.exec(text)?.slice(1).find((part) => part !== undefined);
      if (port === undefined) return;
      clearTimeout(timer);
      done({ child, origin: `http://127.0.0.1:${port}` });
    });
    child.once('exit', () => { clearTimeout(timer); fail(new Error(`the team server stopped: ${text}`)); });
  });
}

/** Invites the viewer as the owner does, and sets the password from the link. */
async function invite(origin) {
  const send = async (path, body, who) => {
    const response = await fetch(`${origin}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(who === undefined ? {} : { cookie: who.cookie, 'x-csrf-token': who.csrf }) }, body: JSON.stringify(body) });
    const answer = await response.json();
    if (!response.ok) throw new Error(`${path} got ${String(response.status)}.`);
    return { answer, cookie: (response.headers.get('set-cookie') ?? '').split(';')[0], csrf: answer.csrf };
  };
  const owner = await send('/__session', { email: OWNER, password: PASSWORD });
  await send('/__hub/backends/shop/start', {}, owner);
  const invited = await send('/__hub/backends/shop/members', { email: VIEWER, name: 'Vera', role: 'viewer' }, owner);
  await send('/__setup', { token: invited.answer.setup.token, password: PASSWORD });
}

async function views(page, origin) {
  await page.goto(origin);
  await page.getByLabel(/email/i).first().fill(VIEWER, { timeout: TIMEOUT });
  await page.getByLabel(/^password/i).first().fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Workspace', level: 1 }).waitFor({ timeout: 30_000 });
  await page.getByText(`${origin}/b/shop`).first().waitFor({ timeout: TIMEOUT });
  const gone = async (name) => { if ((await page.getByRole('button', { name, exact: true }).count()) > 0) throw new Error(`a viewer sees ${name}.`); };
  await gone('New backend');
  await page.getByRole('button', { name: 'Open Shop', exact: true }).click({ timeout: TIMEOUT });
  await openPlace(page, 'Data');
  await page.getByRole('heading', { name: 'products' }).waitFor({ timeout: TIMEOUT });
  await gone('New record');
  await openPlace(page, 'Settings');
  await page.getByRole('status', { name: 'View only' }).waitFor({ timeout: TIMEOUT });
  const text = await page.locator('body').innerText();
  if (/localhost:0|port 0\b|· :0\b/.test(text)) throw new Error('the page names port 0.');
}

/** Runs the walk in a context of its own and gives back what failed. */
export async function walkTeam(browser) {
  const work = mkdtempSync(join(tmpdir(), 'team-walk-'));
  mkdirSync(join(work, 'backends'));
  let team;
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    execFileSync(process.execPath, [cli, 'create', join(work, 'backends', 'shop'), '--name', 'Shop', '--preset', 'products'], { stdio: 'ignore' });
    execFileSync(process.execPath, [cli, 'server', 'owner', 'create', '--data-dir', join(work, 'data'), '--email', OWNER, '--name', 'Olive', '--password-stdin'], { input: PASSWORD, stdio: ['pipe', 'ignore', 'inherit'] });
    team = await startTeam(work);
    await invite(team.origin);
    await views(await context.newPage(), team.origin);
    console.log('W9-team holds: a viewer on a team server sees its address and nothing that changes a backend.');
    return [];
  } catch (failure) {
    return [`W9-team fails: ${failure instanceof Error ? failure.message.split('\n')[0] : String(failure)}`];
  } finally {
    await context.close();
    team?.child.kill('SIGTERM');
    rmSync(work, { recursive: true, force: true });
  }
}
