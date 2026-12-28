// Pictures for the guide's task recipes (T17.J7, T17.W8), taken by `screenshots.mjs --guide <dir>`.
//
// Each recipe page in guide/recipe-*.md gets a light and a dark picture of the place where its work happens, on the part
// that its steps use. The files are named after the page (`recipe-error-states-dark.webp`), and `guide-shots.json` lists
// them with what each one shows. The docs site shows them (`docs-site/public/guide-shots`).
//
// What's new in the app has a few pictures too (T17.K4): `screenshots.mjs --whats-new <dir>` takes RELEASE_SHOTS. They are
// smaller, because every installer and the npm package hold them.
//
// The recipes run on two samples: Shop (the Shop API demo) and Mobile app (the preset with accounts and notifications).
// A picture that shows something of the computer it was taken on is refused.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';

import { cli, maskLan, openPlace, serveMcp, signIn, startWeb } from './web-session.mjs';

const VIEW = { width: 1280, height: 800 };
const RELEASE_VIEW = { width: 1100, height: 720 };
const HOME_VIEW = { width: 1440, height: 900 };
const TONES = ['light', 'dark'];
const TIMEOUT = 8_000;

const SAMPLES = { shop: { name: 'Shop', preset: 'shop-demo' }, mobile: { name: 'Mobile app', preset: 'mobile-app' } };

const route = (name) => ({ role: 'treeitem', name });
const button = (name) => ({ role: 'button', name, exact: true });
const tab = (name) => ({ role: 'tab', name });
/** More room for the route itself. */
const hideRoutes = button('Show or hide the routes');
const send = { ...button('Send'), settle: 800 };

/**
 * Where each picture is taken: a sample, a place of the bar or a page of More with a section of Settings, or Connect from
 * the header, and then what to choose there.
 */
export const RECIPE_SHOTS = [
  {
    id: 'recipe-test-user',
    open: { sample: 'shop', place: 'Requests' },
    steps: [{ role: 'treeitem', name: /Sign in/ }, tab(/^Body · JSON/), send],
    shows: 'A sign-in request in Requests with its username and password, and the tokens in its response',
  },
  {
    id: 'recipe-chain-requests',
    open: { sample: 'shop', place: 'Requests' },
    steps: [{ role: 'treeitem', name: /Sign in/ }, tab(/^Tests/), send],
    shows: 'The Tests of a sign-in request, which keep its token in a variable',
  },
  {
    id: 'recipe-collection-ci',
    open: { sample: 'shop', place: 'Requests' },
    steps: [{ role: 'treeitem', name: /^Shop API/ }, { role: 'button', name: /^Run (?:collection|folder)/, settle: 2500 }],
    shows: 'The report of a run in Requests, with each request and Copy CLI command',
  },
  {
    id: 'recipe-mock-and-proxy',
    open: { sample: 'shop', place: 'Routes' },
    steps: [button('New route')],
    shows: 'Add routes, with the kinds of route to choose from',
  },
  {
    id: 'recipe-ai-agents',
    open: { sample: 'shop', place: 'Agents' },
    shows: 'Agents, where you choose what agents may do: Read only, Standard or Full',
  },
  {
    id: 'recipe-share-with-qa',
    open: { sample: 'shop', connect: true },
    shows: 'Connect, with the base URL and the address of a phone on Wi-Fi',
  },
  {
    id: 'recipe-https-device',
    open: { sample: 'shop', place: 'Settings', section: 'Server and HTTPS' },
    shows: 'Server and HTTPS in Settings, with the port, the certificate and the network',
  },
  {
    id: 'recipe-large-download',
    open: { sample: 'shop', place: 'Routes' },
    steps: [route(/^GET \/orders\/:id\/invoice/), tab('Mock response'), { fold: 'More options' }, { role: 'textbox', name: 'Exact size in bytes', settle: 900 }],
    shows: 'A document in Mock response, with its preview, and Exact size in bytes under More options',
  },
  // These two change what Shop answers, so they come last.
  {
    id: 'recipe-error-states',
    open: { sample: 'shop', place: 'Routes' },
    steps: [route(/^GET \/products\b/), { role: 'radio', name: /Server error$/ }, send],
    shows: 'A route in Routes with Server error as its active response, and the error that it now sends',
  },
  {
    id: 'recipe-offline-slow',
    open: { sample: 'shop', place: 'Simulate' },
    steps: [{ fold: 'Network' }, { role: 'radio', name: 'Slow 3G', exact: true }],
    shows: 'Simulate, with Slow 3G as the network and what it does',
  },
  {
    id: 'recipe-notifications',
    open: { sample: 'mobile', place: 'Routes' },
    steps: [route(/^GET \/notifications\b(?!\/)/), tab('Mock response')],
    shows: 'The route in Routes that lists the notifications of the person who signed in',
  },
  {
    id: 'recipe-person-settings',
    open: { sample: 'mobile', place: 'Routes' },
    steps: [route(/^GET \/notifications\/settings/), tab('Mock response')],
    shows: 'The route in Routes that reads the settings of the person who signed in',
  },
  {
    id: 'recipe-profile-photo',
    open: { sample: 'mobile', place: 'Routes' },
    steps: [route(/^PUT \/auth\/me\/photo/), tab('Body')],
    shows: 'The route in Routes that sets the profile photo, with its request body',
  },
  {
    id: 'recipe-reset-password',
    open: { sample: 'mobile', place: 'Routes' },
    steps: [route(/^POST \/auth\/reset-password/), tab('Body')],
    shows: 'The route in Routes that sets a new password, with the email, the code and the password in its body',
  },
  {
    id: 'recipe-delete-account',
    open: { sample: 'mobile', place: 'Routes' },
    steps: [route(/^POST \/auth\/delete-account/), tab('Body')],
    shows: 'The route in Routes that closes an account, with the password in its body',
  },
];

/** The pictures of What's new, by the `picture` of an item in `app/src/guide/discovery.ts`. */
export const RELEASE_SHOTS = [
  {
    id: 'file',
    open: { sample: 'shop', place: 'Routes' },
    steps: [route(/^GET \/products\/:id\/image/), { role: 'textbox', name: 'id', exact: true, fill: '1' }, tab('Mock response'), hideRoutes, { role: 'separator', name: 'Resize the response', press: 'End' }],
  },
  {
    id: 'error',
    open: { sample: 'shop', place: 'Routes' },
    steps: [route(/^GET \/products\b/), { role: 'radio', name: /Server error$/ }, send, hideRoutes],
  },
  {
    id: 'traffic',
    open: { sample: 'shop', place: 'Traffic' },
    steps: [{ role: 'button', name: /^GET \/api\/v1\/products$/, settle: 600 }],
  },
  {
    id: 'simulate',
    open: { sample: 'shop', place: 'Simulate' },
    steps: [{ fold: 'Network' }, { role: 'radio', name: 'Slow 3G', exact: true }],
  },
];

const call = (name) => [route(name), send];
/** The first page of the docs site has these, across the whole page. */
export const HOME_SHOTS = [
  {
    id: 'error',
    open: { sample: 'shop', place: 'Routes' },
    // Longer, so the numbers below count the call too.
    steps: [route(/^GET \/products\b/), { role: 'radio', name: /Server error$/ }, { ...send, settle: 3000 }],
  },
  {
    id: 'traffic',
    open: { sample: 'shop', place: 'Routes' },
    steps: [
      ...call(/^GET \/categories/),
      ...call(/^GET \/orders/),
      route(/^GET \/products\b/),
      { role: 'radio', name: /Server error$/ },
      send,
      button('Traffic'),
      { role: 'button', name: /^GET \/api\/v1\/products$/, settle: 600 },
    ],
  },
  {
    id: 'file',
    open: { sample: 'shop', place: 'Routes' },
    steps: [
      route(/^GET \/products\/:id\/image/),
      { role: 'textbox', name: 'id', exact: true, fill: '1' },
      tab('Mock response'),
      { role: 'textbox', name: 'Words', exact: true, fill: '', settle: 300 },
      { role: 'textbox', name: 'Words', exact: true, fill: 'Essence Mascara', settle: 1500 },
      { ...button('Test draft'), settle: 1200 },
    ],
  },
  { id: 'data', open: { sample: 'shop', place: 'Data' }, steps: [{ role: 'button', name: /^products/, settle: 600 }] },
  { id: 'agents', open: { sample: 'shop', place: 'Agents' } },
  // The last one, because the others would show the slow network too.
  {
    id: 'network',
    open: { sample: 'shop', place: 'Simulate' },
    steps: [{ fold: 'Network' }, { role: 'radio', name: 'Slow 3G', exact: true }],
  },
];

/** What must not be in a picture: the name of the person, their folders and the address of their computer. */
function privateWords(work) {
  const own = Object.values(networkInterfaces()).flat().filter((net) => net && !net.internal).map((net) => net.address);
  // The user of a CI machine is a word such as `runner`, not a person.
  const person = process.env.CI ? '' : userInfo().username;
  return [person, userInfo().homedir, work, tmpdir(), ...own].filter((word) => word.length > 3);
}

async function choose(page, { settle = 250, role, fold, fill, press, ...find }) {
  if (fill !== undefined) await page.getByRole(role, find).first().fill(fill, { timeout: TIMEOUT });
  else if (press !== undefined) await page.getByRole(role, find).first().press(press, { timeout: TIMEOUT });
  else if (fold === undefined) await page.getByRole(role, find).first().click({ timeout: TIMEOUT });
  else {
    // A fold that is in use is open already, and a click would close it.
    const part = page.locator('details').filter({ has: page.locator('summary', { hasText: fold }) }).first();
    if (!(await part.evaluate((details) => details.open, undefined, { timeout: TIMEOUT }))) await part.locator('summary').first().click({ timeout: TIMEOUT });
  }
  await page.waitForTimeout(settle);
}

/** The picture as WebP, a third of the size of a PNG. The browser makes it, so this needs no other package. */
async function webp(blank, png, quality) {
  const data = await blank.evaluate(async ([source, amount]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', amount);
  }, [png.toString('base64'), quality]);
  return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
}

async function open(page, { place, section, connect }) {
  // A place of the bar chooses the backend, and the pages of More then show it.
  await openPlace(page, 'Routes');
  await page.getByRole('button', { name: 'Connect', exact: true }).first().waitFor({ timeout: TIMEOUT });
  await openPlace(page, place ?? 'Routes');
  await page.getByRole('heading', { name: place ?? 'Routes', level: 1 }).waitFor({ state: 'attached', timeout: TIMEOUT });
  if (section) await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: section, exact: true }).click({ timeout: TIMEOUT });
  if (connect) {
    await choose(page, button('Connect'));
    await page.getByRole('dialog').waitFor({ timeout: TIMEOUT });
  }
}

/**
 * Takes the pictures of `shots`. One that cannot be taken is logged, and its old file is gone.
 * With `only`, the id of one, the others stay as they are.
 * @param {{ browser: import('playwright').Browser, out: string, port: number, only?: string }} options
 */
async function shoot({ browser, out, port, only }, { shots, view, scale, quality }) {
  const wanted = shots.filter(({ id }) => only === undefined || id === only);
  if (wanted.length === 0) throw new Error(`No picture is called ${only}.`);
  mkdirSync(out, { recursive: true });
  const blankContext = await browser.newContext();
  const blank = await blankContext.newPage();
  // Both samples at the same time, each with its own engine and port.
  await Promise.all(Object.entries(SAMPLES).filter(([sample]) => wanted.some(({ open: from }) => from.sample === sample)).map(async ([sample, { name, preset }], index) => {
    const work = mkdtempSync(join(tmpdir(), 'guide-shots-'));
    const secrets = privateWords(work);
    // A home of its own, so no picture shows the agents and settings of the person who runs this.
    const env = { ...process.env, HOME: work, USERPROFILE: work };
    mkdirSync(join(work, 'backends'));
    execFileSync(process.execPath, [cli, 'create', join(work, 'backends', sample), '--name', name, '--preset', preset, '--port', String(port + index)], { stdio: 'inherit', env });
    const web = await startWeb(join(work, 'backends'), env);
    const context = await browser.newContext({ viewport: view, deviceScaleFactor: scale });
    let desktop;
    try {
      await maskLan(context);
      if (sample === 'shop') {
        const dir = join(work, 'desktop');
        execFileSync(process.execPath, [cli, 'create', dir, '--name', name, '--preset', preset], { stdio: 'ignore', env });
        desktop = await serveMcp(context, dir, env);
      }
      const page = await context.newPage();
      await signIn(page, web.origin, web.code);
      const card = page.getByRole('listitem', { name });
      await card.getByRole('button', { name: 'Start', exact: true }).click({ timeout: TIMEOUT });
      await card.getByRole('button', { name: 'Stop', exact: true }).waitFor({ timeout: 30_000 });
      for (const shot of wanted.filter((item) => item.open.sample === sample)) {
        for (const tone of TONES) {
          await page.emulateMedia({ colorScheme: tone, reducedMotion: 'reduce' });
          const file = `${shot.id}-${tone}.webp`;
          // A picture that fails must not leave the old one in its place.
          rmSync(join(out, file), { force: true });
          try {
            // From the start each time, so no picture shows the tabs that the one before it opened.
            await page.evaluate((value) => {
              localStorage.clear();
              localStorage.setItem('studio.theme.v1', value);
              localStorage.setItem('mockrain.tips.enabled', 'false');
            }, tone);
            await page.goto(`${web.origin}/`);
            await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'attached', timeout: 30_000 });
            await open(page, shot.open);
            for (const step of shot.steps ?? []) await choose(page, step);
            // The notice about a change would cover the part that changed.
            const notice = page.getByRole('button', { name: /^Dismiss/ }).first();
            if (await notice.isVisible()) await notice.click({ timeout: TIMEOUT });
            await page.waitForTimeout(800);
            const seen = await page.evaluate(() => `${document.body.innerText}\n${[...document.querySelectorAll('input, textarea')].map((field) => field.value).join('\n')}`);
            const found = secrets.filter((word) => seen.includes(word));
            if (found.length > 0) throw new Error(`the page shows ${String(found.length)} words of this computer`);
            writeFileSync(join(out, file), await webp(blank, await page.screenshot(), quality));
            console.log(`saved ${file}`);
          } catch (failure) {
            console.warn(`skipped ${shot.id} (${tone}): ${failure instanceof Error ? failure.message.split('\n')[0] : String(failure)}`);
          }
        }
      }
    } finally {
      await context.close();
      desktop?.child.kill('SIGTERM');
      web.child.kill('SIGTERM');
      rmSync(work, { recursive: true, force: true });
    }
  }));
  await blankContext.close();
  return shots.filter(({ id }) => TONES.every((tone) => existsSync(join(out, `${id}-${tone}.webp`))));
}

/** The pictures of What's new. */
export const shootRelease = (options) => shoot(options, { shots: RELEASE_SHOTS, view: RELEASE_VIEW, scale: 1.25, quality: 0.8 });

/** The pictures of the first page of the docs site. */
export const shootHome = (options) => shoot(options, { shots: HOME_SHOTS, view: HOME_VIEW, scale: 2, quality: 0.86 });

/** The pictures of every recipe, and the list of them. */
export async function shootRecipes(options) {
  const list = (await shoot(options, { shots: RECIPE_SHOTS, view: VIEW, scale: 2, quality: 0.86 })).map(({ id, shows }) => ({
    id,
    light: `${id}-light.webp`,
    dark: `${id}-dark.webp`,
    shows,
    width: VIEW.width,
    height: VIEW.height,
  }));
  writeFileSync(join(options.out, 'guide-shots.json'), `${JSON.stringify(list, null, 2)}\n`);
  return list;
}
