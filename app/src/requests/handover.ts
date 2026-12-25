import type { RunnerHistoryEntry } from '../api/admin-api.gen';

/** A sent request that another place gives to Requests: to open in a new tab, or to save too. */
export type Handover = Readonly<{ backend: string; entry: RunnerHistoryEntry; save: boolean }>;

let waiting: Handover | null = null;

/** Requests loads when it first opens, so the request waits here until the screen can take it. */
export function handToRequests(handover: Handover): void {
  waiting = handover;
}

/** The request that waits for this backend. It is given out once. */
export function takeHandover(backend: string): Handover | null {
  if (waiting?.backend !== backend) return null;
  const taken = waiting;
  waiting = null;
  return taken;
}
