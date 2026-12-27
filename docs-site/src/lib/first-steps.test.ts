import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { firstAnswer, firstSteps } from './first-steps';

const cli = resolve('../engine/src/cli.ts');
/** The words after `npx mockrain`. */
const args = (command: string) => command.replace(/^npx mockrain /, '').split(' ');

it('W8: the first steps work in an empty folder, with the answer that the page says', { timeout: 60_000 }, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'first-steps-'));
  const env = { ...process.env, HOME: folder, USERPROFILE: folder };
  const [create, serve, send] = firstSteps.map(({ command }) => command);
  try {
    execFileSync(process.execPath, [cli, ...args(create)], { cwd: folder, env });
    // The port of the page can be taken on this computer, so the test asks for a free one.
    const backend = spawn(process.execPath, [cli, ...args(serve).slice(0, -1), '0'], { cwd: folder, env });
    try {
      let printed = '';
      const port = await new Promise<number>((done, fail) => {
        backend.stdout.setEncoding('utf8').on('data', (text: string) => {
          printed += text;
          const found = /"port":(\d+)/.exec(printed)?.[1];
          if (found !== undefined) done(Number(found));
        });
        backend.once('exit', () => { fail(new Error(`The backend stopped.\n${printed}`)); });
        setTimeout(() => { fail(new Error(`The backend did not start.\n${printed}`)); }, 30_000).unref();
      });
      const url = new URL(send.replace(/^curl /, ''));
      const response = await fetch(`http://localhost:${String(port)}${url.pathname}`);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(firstAnswer);
    } finally {
      const gone = once(backend, 'exit');
      backend.kill();
      await gone;
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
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
