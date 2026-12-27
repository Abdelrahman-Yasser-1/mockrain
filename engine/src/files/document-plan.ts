import type { Rng } from '../import/generate.ts';

import type { DocumentFormat } from './formats.ts';
import { CSV_ROWS, DOCUMENT_PAGES_MAX, DOCUMENT_ROWS_MAX } from './limits.ts';

export const PAPERS = ['a4', 'letter'] as const;
export type Paper = (typeof PAPERS)[number];

/** Everything a writer needs to know: no placeholder is left in it, and every number is inside the limits. */
export interface DocumentPlan {
  format: DocumentFormat;
  /** The number of pages, or `undefined` for as many as the words need. */
  pages?: number;
  rows?: number;
  paper: Paper;
  sideways: boolean;
  title: string;
  /** The words of the person. Without them there is only made-up text. */
  text?: string;
  /** The file has an exact length, so a text or a table starts empty and is filled up to it. */
  exact: boolean;
  /** What the made-up text comes from. */
  seed: string;
}

export interface DocumentWish {
  format: DocumentFormat;
  pages?: number | undefined;
  rows?: number | undefined;
  paper?: Paper | undefined;
  sideways?: boolean | undefined;
  title?: string | undefined;
  text?: string | undefined;
  exact?: boolean | undefined;
}

const clamp = (value: number, max: number): number => Math.min(Math.max(Math.trunc(value), 1), max);

/** Fills in what was left out, and keeps the numbers inside the limits. */
export function planDocument(wish: DocumentWish, rng: Rng): DocumentPlan {
  const exact = wish.exact === true;
  const rows = wish.format !== 'csv' ? undefined : wish.rows === undefined ? (exact ? undefined : CSV_ROWS) : clamp(wish.rows, DOCUMENT_ROWS_MAX);
  return {
    format: wish.format,
    ...(wish.pages === undefined ? {} : { pages: clamp(wish.pages, DOCUMENT_PAGES_MAX) }),
    ...(rows === undefined ? {} : { rows }),
    paper: wish.paper ?? 'a4',
    sideways: wish.sideways === true,
    title: (wish.title ?? '').replace(/\s*\n\s*/g, ' ').trim(),
    ...(wish.text === undefined ? {} : { text: wish.text }),
    exact,
    seed: rng.hex(8),
  };
}
