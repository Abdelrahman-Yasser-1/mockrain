import { createHash, randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { join } from 'node:path';

import { writeFileAtomic } from '../folder.ts';
import type { RunnerHistoryEntry, RunnerHistoryRow, RunnerHistorySource } from '../shared/admin-api.ts';
import { kindOf, readNoFollow } from './files.ts';

/** The history of sent requests, in `.data` (local, never in a snapshot). */
export const HISTORY_FILE = 'runner-history.json';
/** How many entries of each source are kept, so many sends from routes never push out those of Requests. */
export const MAX_HISTORY = 200;
/** The largest the file grows: past it the oldest entries go, of any source. */
export const MAX_HISTORY_BYTES = 4 * 1024 * 1024;
/** An entry larger than this is kept without its body. */
export const MAX_HISTORY_ENTRY_BYTES = 1024 * 1024;
/** Versions before T17.N5 had no limit in bytes, so a larger file is still read once and then trimmed. */
const MAX_READ_BYTES = 64 * 1024 * 1024;

const HISTORY_SOURCES: readonly RunnerHistorySource[] = ['request', 'route', 'draft'];
export const isHistorySource = (value: unknown): value is RunnerHistorySource => (HISTORY_SOURCES as readonly unknown[]).includes(value);

/** An entry as its file holds it. Keys and sources this version does not know are kept when the file is written again. */
type Stored = RunnerHistoryEntry & { id: string };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function isEntry(value: unknown): value is RunnerHistoryEntry {
  if (!isObject(value) || typeof value.at !== 'string' || !isObject(value.request)) return false;
  const { method, url, headers } = value.request;
  return typeof method === 'string' && typeof url === 'string' && Array.isArray(headers) && headers.every((header) => isObject(header) && typeof header.name === 'string' && typeof header.value === 'string');
}

const sourceOf = (entry: RunnerHistoryEntry): RunnerHistoryRow['source'] => (entry.source === undefined ? 'request' : isHistorySource(entry.source) ? entry.source : 'other');

/**
 * Gives the entries of older versions an id made from what they hold, so it is the same on every read until the file is
 * written with it. Equal entries are numbered from the oldest, because new ones are added at the other end.
 */
function withIds(entries: readonly RunnerHistoryEntry[]): Stored[] {
  const seen = new Map<string, number>();
  return entries
    .toReversed()
    .map((entry): Stored => {
      if (typeof entry.id === 'string' && entry.id !== '') return { ...entry, id: entry.id };
      const hash = createHash('sha256').update(JSON.stringify(entry)).digest('hex').slice(0, 24);
      const count = (seen.get(hash) ?? 0) + 1;
      seen.set(hash, count);
      return { ...entry, id: `${hash}-${String(count)}` };
    })
    .toReversed();
}

const sizeOf = (entry: Stored): number => Buffer.byteLength(JSON.stringify(entry));

/** The newest entries that fit: at most 200 of each source, and at most 4 MB together. */
function trimmed(entries: readonly Stored[]): Stored[] {
  const counts = new Map<unknown, number>();
  const kept: Stored[] = [];
  let bytes = 3; // the brackets and the line end
  for (const entry of entries) {
    const source = entry.source ?? 'request';
    const count = (counts.get(source) ?? 0) + 1;
    if (count > MAX_HISTORY) continue;
    bytes += sizeOf(entry) + 1;
    if (bytes > MAX_HISTORY_BYTES) break;
    counts.set(source, count);
    kept.push(entry);
  }
  return kept;
}

/**
 * The requests a person sent from the app (T17.E1, T17.N5), newest first, in one file. Every change reads the file,
 * changes it and replaces it in one step without waiting in between, so a removal and a new entry never undo each other.
 */
export class RunnerHistory {
  private readonly path: string;
  private readonly onProblem: (message: string) => void;

  constructor(dataDir: string, onProblem: (message: string) => void = () => undefined) {
    this.path = join(dataDir, HISTORY_FILE);
    this.onProblem = onProblem;
  }

  list(source?: RunnerHistorySource): RunnerHistoryRow[] {
    const rows = this.read().map((entry): RunnerHistoryRow => ({ ...entry, source: sourceOf(entry) }));
    return source === undefined ? rows : rows.filter((row) => row.source === source);
  }

  /** Adds a sent request at the top. A history that cannot be written is reported and never fails the send. */
  record(entry: RunnerHistoryEntry): void {
    try {
      let added: Stored = { id: randomUUID(), ...entry };
      if (sizeOf(added) > MAX_HISTORY_ENTRY_BYTES) {
        const { body: _body, ...request } = added.request;
        added = { ...added, request, bodyLeftOut: true };
      }
      this.write([added, ...this.read()]);
    } catch (error) {
      this.onProblem(error instanceof Error ? error.message : String(error));
    }
  }

  /** Removes one entry. False when no entry has this id. */
  remove(id: string): boolean {
    const entries = this.read();
    const left = entries.filter((entry) => entry.id !== id);
    if (left.length === entries.length) return false;
    this.write(left);
    return true;
  }

  /** Removes every entry, or those of one source. */
  clear(source?: RunnerHistorySource): void {
    const left = source === undefined ? [] : this.read().filter((entry) => sourceOf(entry) !== source);
    if (left.length > 0) this.write(left);
    else if (kindOf(this.path) === 'file') rmSync(this.path);
  }

  /** What the file holds. A file that is no history counts as empty, and an entry that cannot be read is left out. */
  private read(): Stored[] {
    if (kindOf(this.path) !== 'file') return [];
    try {
      const parsed: unknown = JSON.parse(readNoFollow(this.path, MAX_READ_BYTES));
      return Array.isArray(parsed) ? withIds(parsed.filter(isEntry)) : [];
    } catch {
      return [];
    }
  }

  private write(entries: readonly Stored[]): void {
    writeFileAtomic(this.path, `${JSON.stringify(trimmed(entries))}\n`);
  }
}
