import type { Scenario } from '../schema.ts';

/** Available on every endpoint. An endpoint's own `scenarios` of the same name win. */
export const BUILTIN_SCENARIOS: Readonly<Record<string, Scenario>> = {
  notFound: { status: 404 },
  unauthorized: { status: 401 },
  forbidden: { status: 403 },
  rateLimited: { status: 429 },
  serverError: { status: 500 },
  unavailable: { status: 503 },
  slow: { delayMs: 3000 },
};

/**
 * How the scenario of a request was chosen: the `x-mockrain-scenario` header, an earlier scenario's `then` hand-over, the
 * scenario forced with the admin API, the scenario's `when` conditions, the route's `rotation`, or `normal` when no scenario applied and the
 * endpoint answered as usual. A hand-over to the normal response is `then` too.
 */
export type MatchedBy = 'header' | 'then' | 'forced' | 'when' | 'rotation' | 'normal';

/** Header that picks a scenario for one request. It wins over the scenario set with the admin API. */
export const SCENARIO_HEADER = 'x-mockrain-scenario';

/**
 * Header that answers one request with a draft scenario, by the token `POST /drafts` gave for it (T17.S3b, Test
 * response). The draft is not saved and changes nothing the app gets; the token is random and lasts ten minutes.
 */
export const DRAFT_HEADER = 'x-mockrain-draft';

/** How long a Test response draft answers, and how many drafts the engine keeps at once. */
export const DRAFT_TTL_MS = 10 * 60_000;
export const MAX_DRAFTS = 100;
