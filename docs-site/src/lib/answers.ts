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

/** What an app that calls the route shows its user. The words of the errors are its own. */
export type PhoneView = Readonly<{ kind: 'product'; title: string; text: string; price: number } | { kind: 'problem'; title: string; text: string }>;

const problems: Readonly<Record<number, Readonly<{ title: string; text: string }>>> = {
  404: { title: 'This product is gone', text: 'Look for another one in the shop.' },
  429: { title: 'Too many tries', text: 'Wait a minute, then try again.' },
};

export function phoneShows({ status, body }: Answer): PhoneView {
  if (status >= 400) return { kind: 'problem', ...(problems[status] ?? { title: 'Something went wrong', text: 'It is not your fault. Try again soon.' }) };
  const { title, description, price } = JSON.parse(body) as { title: string; description: string; price: number };
  return { kind: 'product', title, text: description, price };
}

export function preview(answer: Answer, waiting: boolean) {
  const status = waiting ? `Waiting for ${answer.waitMs / 1000} seconds…` : `${answer.status} ${answer.label}`;
  return {
    call: `GET ${askedPath} · ${status}`,
    json: waiting ? '' : JSON.stringify(JSON.parse(answer.body), null, 2),
  };
}
