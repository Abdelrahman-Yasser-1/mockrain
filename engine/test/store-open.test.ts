import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { Store } from '../src/store.ts';

import { tempDir } from './helpers.ts';

let other: ChildProcess | undefined;
afterEach(() => { other?.kill(); });

/** Another process that makes the database file and writes to it for a while, before anybody turned WAL on. */
async function writeElsewhere(path: string, forMs: number): Promise<void> {
  const script = `const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(process.argv[1]);
    db.exec('CREATE TABLE other (a); BEGIN IMMEDIATE');
    console.log('writing');
    setTimeout(() => db.exec('COMMIT'), Number(process.argv[2]));`;
  other = spawn(process.execPath, ['--no-warnings', '-e', script, path, String(forMs)], { stdio: ['ignore', 'pipe', 'inherit'] });
  if (other.stdout !== null) await once(other.stdout, 'data');
}

it('waits for another process that is writing to a new file', async () => {
  const path = join(tempDir(), 'backend.db');
  await writeElsewhere(path, 300);
  const store = Store.open(path);
  expect(store.db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });
  store.close();
});
