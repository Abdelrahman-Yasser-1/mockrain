import { firstAnswer } from './first-steps';

/**
 * What the first page shows for one route: the answers that the engine really gives. `answers.test.ts` asks the engine
 * of this repository for each one and compares it.
 */
export type Answer = Readonly<{
  id: string;
  /** The name of the response in the app. */
  label: string;
  /** The value of `x-mockrain-scenario` that picks it. Without one, the active response answers. */
  scenario?: string;
  status: number;
  type: string;
  body: string;
  waitMs: number;
}>;

export const askedPath = '/products/1';

const problem = (status: number, title: string) => ({
  status,
  type: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title, status, message: title }),
  waitMs: 0,
});
const product = { status: 200, type: 'application/json; charset=utf-8', body: firstAnswer };

export const answers: readonly [Answer, ...Answer[]] = [
  { id: 'normal', label: 'Normal', ...product, waitMs: 0 },
  { id: 'not-found', label: 'Not found', scenario: 'notFound', ...problem(404, 'Not Found') },
  { id: 'rate-limited', label: 'Rate limited', scenario: 'rateLimited', ...problem(429, 'Too Many Requests') },
  { id: 'server-error', label: 'Server error', scenario: 'serverError', ...problem(500, 'Internal Server Error') },
  { id: 'slow', label: 'Slow', scenario: 'slow', ...product, waitMs: 3000 },
];
