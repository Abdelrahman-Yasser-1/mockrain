// The web dashboard with sample backends, for the scripts that take screenshots of it (screenshots.mjs and
// design-shots.mjs): run the engine's `web` command on a backends folder and sign in with the code it prints.
import { spawn } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The engine's command line, run from its TypeScript source. */
export const cli = resolve(dirname(fileURLToPath(import.meta.url)), '../../engine/src/cli.ts');

/** The command line as the npm package ships it (`yarn workspace mockrain build`), for the scripts that measure time. */
export const packedCli = resolve(dirname(fileURLToPath(import.meta.url)), '../../engine/dist/cli.mjs');

/** Runs `web` and resolves once the engine has printed its address and the one-time login code. */
export function startWeb(backendsDir, env = process.env, program = cli) {
  const child = spawn(
    process.execPath,
    [program, 'web', '--backends-dir', backendsDir, '--admin-port', '0', '--no-open'],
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
    // The hub closes a connection that was idle. A browser asks again by itself when that crosses its call; this does not.
    const response = await route.fetch({ maxRetries: 2 });
    const info = await response.json();
    const real = info.lan;
    if (real) {
      info.lan = SHOT_LAN;
      info.missingAddresses = info.missingAddresses.map((address) => (address === real ? SHOT_LAN : address));
    }
    await route.fulfill({ response, json: info });
  });
}

/** The folder of the backend in the setup of an agent, in place of the temporary one. */
const SHOT_DIR = '/Users/you/backends/shop';

/**
 * Agents works in the desktop app, which starts each backend with `serve`. The web dashboard starts it without MCP. So a
 * second engine serves the same sample as the desktop app does, and the page gets the answers about MCP from there.
 *
 * `env` has a home folder of its own, because the token for agents is kept there. Resolves with the process and `ask`,
 * which sends a request to the admin API of this engine.
 */
export async function serveMcp(context, dir, env, isOn = () => true) {
  const child = spawn(process.execPath, [cli, 'serve', dir, '--port', '0'], { env, stdio: ['ignore', 'pipe', 'ignore'] });
  const { admin } = await new Promise((done, fail) => {
    let text = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      text += chunk;
      const line = text.split('\n').find((item) => item.startsWith('{"event":"ready"'));
      if (line !== undefined && text.includes(`${line}\n`)) done(JSON.parse(line));
    });
    child.once('exit', () => { fail(new Error('The engine with MCP stopped.')); });
  });
  const ask = (path, body) => fetch(`http://${admin.host}:${String(admin.port)}/__admin${path}`, {
    headers: { Authorization: `Bearer ${admin.token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
  });
  await context.route(/\/__admin\/b\/[^/]+\/mcp(\/\w+)?$/, async (routed) => {
    if (!isOn()) return routed.fallback();
    const response = await ask(/\/mcp(\/\w+)?$/.exec(new URL(routed.request().url()).pathname)?.[0] ?? '');
    await routed.fulfill({ status: response.status, contentType: 'application/json', body: (await response.text()).replaceAll(realpathSync(dir), SHOT_DIR).replaceAll(dir, SHOT_DIR) });
  });
  return { child, ask };
}
