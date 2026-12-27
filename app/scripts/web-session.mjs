// The web dashboard with sample backends, for the scripts that take screenshots of it (screenshots.mjs and
// design-shots.mjs): run the engine's `web` command on a backends folder and sign in with the code it prints.
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The engine's command line, run from its TypeScript source. */
export const cli = resolve(dirname(fileURLToPath(import.meta.url)), '../../engine/src/cli.ts');

/** Runs `web` and resolves once the engine has printed its address and the one-time login code. */
export function startWeb(backendsDir, env = process.env) {
  const child = spawn(
    process.execPath,
    [cli, 'web', '--backends-dir', backendsDir, '--admin-port', '0', '--no-open'],
    {
      env,
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  return new Promise((resolveStart, reject) => {
    let text = '';
    const timer = setTimeout(() => {
      reject(new Error(`The engine did not print its login code:\n${text}`));
    }, 60_000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      text += chunk;
      const url = /Dashboard:\s+(\S+)/.exec(text)?.[1];
      const code = /Login code:\s+(\S+)/.exec(text)?.[1];
      if (url !== undefined && code !== undefined) {
        clearTimeout(timer);
        resolveStart({ child, origin: new URL(url).origin, code });
      }
    });
    child.on('exit', (status) => {
      clearTimeout(timer);
      reject(new Error(`The engine stopped (exit ${status}):\n${text}`));
    });
  });
}

export async function signIn(page, origin, code, timeout = 15_000) {
  await page.goto(`${origin}/login`);
  await page.getByLabel('Login code').fill(code, { timeout });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Workspace' }).waitFor({ timeout: 30_000 });
}

/** What opens from More in the bar (`MORE` in app/src/yard/places.ts). Every other place has a button of its own. */
const IN_MORE = ['Workspace', 'Settings', 'Agents', 'Share', "What's new", 'About'];

/** Opens a place from the bar, or a page from its More menu. */
export async function openPlace(page, name, timeout = 15_000) {
  const bar = page.getByRole('navigation', { name: 'Places' });
  if (!IN_MORE.includes(name)) {
    await bar.getByRole('button', { name, exact: true }).click({ timeout });
    return;
  }
  await bar.getByRole('button', { name: 'More', exact: true }).click({ timeout });
  await page.getByRole('menu', { name: 'More' }).getByRole('menuitem', { name, exact: true }).click({ timeout });
}

/** The address of this computer in every picture, so runs on two computers draw the same and none shows a real one. */
export const SHOT_LAN = '192.168.1.20';

/** Puts `SHOT_LAN` in place of the real address of this computer, wherever the app shows it. */
export async function maskLan(context) {
  await context.route('**/__hub/backends/*/cert-info', async (route) => {
    const response = await route.fetch();
    const info = await response.json();
    const real = info.lan;
    if (real) {
      info.lan = SHOT_LAN;
      info.missingAddresses = info.missingAddresses.map((address) => (address === real ? SHOT_LAN : address));
    }
    await route.fulfill({ response, json: info });
  });
}
