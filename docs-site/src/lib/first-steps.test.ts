import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { beforeRelease, firstAnswer, firstSteps } from './first-steps';
import { args, withShop } from './shop.testkit';

it('W8: the first steps work in an empty folder, with the answer that the page says', { timeout: 60_000 }, async () => {
  await withShop(async (address) => {
    const send = firstSteps[2].command;
    const response = await fetch(`${address}${new URL(send.replace(/^curl /, '')).pathname}`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(firstAnswer);
  });
});

it('W8: the docs open with the same steps and the same answer as the first page of the site', () => {
  const page = readFileSync('content/docs/index.mdx', 'utf8');
  const places = [...firstSteps.map(({ command }) => command), firstAnswer].map((text) => page.indexOf(text));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
});

it('W8: the call goes to the port that the backend starts on', () => {
  const [, serve, send] = firstSteps.map(({ command }) => command);
  expect(new URL(send.replace(/^curl /, '')).port).toBe(args(serve).at(-1));
});

it('W8: the docs and the first page say the same about the time before the release', () => {
  expect(readFileSync('content/docs/index.mdx', 'utf8')).toContain(`\`${beforeRelease.command}\``);
  expect(existsSync(`../${beforeRelease.command.replace(/^node /, '')}`)).toBe(true);
});
