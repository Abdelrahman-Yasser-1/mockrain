import type { RequestEntry } from '../api/types';
import { useKeptDraft } from '../hooks/useKeptDraft';

/** The newest call when Traffic was cleared. The ids start again when the backend does, so the time belongs to it. */
export type Cleared = Readonly<{ id: number; at: string }>;

/** Whether a call was there when Traffic was cleared. */
export const wasCleared = (entry: RequestEntry, cleared: Cleared | null): boolean => cleared !== null && entry.id <= cleared.id && entry.at <= cleared.at;

/** Where Traffic of a backend was cleared. It outlives the page, because the engine sends its whole log again each time. */
export const useCleared = (backend: string) => useKeptDraft<Cleared>(`cleared:${backend}`);
