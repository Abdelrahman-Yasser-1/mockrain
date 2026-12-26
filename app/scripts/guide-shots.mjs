// Screenshots for the guide's task recipes (T17.J7), taken by `screenshots.mjs --guide <dir>`.
//
// Each recipe page in guide/recipe-*.md gets one light screenshot of the place where its work
// happens, on the part the steps use. The files are named after the page id (`recipe-error-states.png`), and
// `guide-shots.json` lists them with the page id and what the shot shows. The app does not show these pictures; the
// docs site built from guide/ (J8) does. Because they are retaken from the web build, they stay current.

import { openPlace } from './web-session.mjs';

/**
 * Where each recipe's shot is taken. `open` is a place of the bar or a page of More, with a section of Settings when
 * the shot needs one, or Connect from the header.
 */
export const RECIPE_SHOTS = [
  {
    id: 'recipe-error-states',
    open: { place: 'Routes' },
    shows: 'Routes, with a route and its active response',
  },
  {
    id: 'recipe-offline-slow',
    open: { place: 'Simulate' },
    shows: 'Simulate, with the delay and where to check its effect',
  },
  {
    id: 'recipe-test-user',
    open: { place: 'Requests' },
    shows: 'Requests, with the saved requests',
  },
  {
    id: 'recipe-chain-requests',
    open: { place: 'Requests' },
    shows: 'Requests, with the saved requests and environments',
  },
  {
    id: 'recipe-collection-ci',
    open: { place: 'Requests' },
    shows: 'Requests, where Run starts a collection run',
  },
  {
    id: 'recipe-mock-and-proxy',
    open: { place: 'Routes' },
    shows: 'Routes, where you add the endpoints to mock',
  },
  {
    id: 'recipe-ai-agents',
    open: { place: 'Agents' },
    shows: 'Agents, with the access switch and setup buttons',
  },
  {
    id: 'recipe-share-with-qa',
    open: { connect: true },
    shows: 'Connect, with the base URL and the Phone on Wi-Fi address',
  },
  {
    id: 'recipe-https-device',
    open: { place: 'Settings', section: 'Server and HTTPS' },
    shows: 'Settings, the Server and HTTPS section',
  },
];

/**
 * Takes each recipe's shot with the walk's helpers. A shot that cannot be taken is logged and left out.
 * @param {{ page: import('playwright').Page, out: string, step: Function, goHome: Function, heading: Function }} walk
 * @returns {Promise<Array<{ id: string, file: string, shows: string }>>}
 */
export async function shootRecipes({ page, out, step, goHome, heading }) {
  const { join } = await import('node:path');
  const taken = [];
  for (const shot of RECIPE_SHOTS) {
    await step(`guide ${shot.id}`, async () => {
      await goHome(page);
      if (shot.open.place) {
        await openPlace(page, shot.open.place);
        await heading(page, shot.open.place);
        if (shot.open.section) {
          await page
            .getByRole('navigation', { name: 'Settings sections' })
            .getByRole('button', { name: shot.open.section, exact: true })
            .click({ timeout: 15_000 });
        }
      } else {
        await openPlace(page, 'Routes');
        await heading(page, 'Routes');
        await page
          .getByRole('button', { name: 'Connect', exact: true })
          .first()
          .click({ timeout: 15_000 });
        await page.getByRole('dialog').waitFor({ timeout: 15_000 });
      }
      await page.waitForTimeout(600);
      const file = `${shot.id}.png`;
      await page.screenshot({ path: join(out, file) });
      if (shot.open.connect) await page.keyboard.press('Escape');
      taken.push({ id: shot.id, file, shows: shot.shows });
      console.log(`saved guide/${file}`);
    });
  }
  return taken;
}
