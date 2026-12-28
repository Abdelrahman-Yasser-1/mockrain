import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { firstSteps } from './first-steps';

const cli = resolve('../engine/src/cli.ts');
/** The words after `npx mockrain`. */
export const args = (command: string) => command.replace(/^npx mockrain /, '').split(' ');

/** Runs the first steps of the site with the engine of this repository, and gives `visit` the address of the backend. */
export async function withShop(visit: (address: string) => Promise<void>): Promise<void> {
  const folder = mkdtempSync(join(tmpdir(), 'first-steps-'));
  const env = { ...process.env, HOME: folder, USERPROFILE: folder };
  const [create, serve] = firstSteps.map(({ command }) => command);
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
      await visit(`http://localhost:${String(port)}`);
    } finally {
      const gone = once(backend, 'exit');
      backend.kill();
      await gone;
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
