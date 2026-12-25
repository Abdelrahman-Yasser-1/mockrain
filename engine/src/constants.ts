/**
 * Header names and fixed values that clients, tests and the dashboard all rely on. One module, so a name is never
 * spelled twice.
 */

/** `x-mockrain-test-mode: 1` makes every delay, throttle and timeout 0 for that request. */
export const TEST_MODE_HEADER = 'x-mockrain-test-mode';
/** With test mode on, `x-mockrain-test-delays: 1` keeps the configured delays and throttling (a developer's opt-in). */
export const TEST_DELAYS_HEADER = 'x-mockrain-test-delays';

/** Faults and limits (rate limits, failure and drop rates, offline) are off in test mode unless a request sends `x-mockrain-test-faults: 1`. */
export const TEST_FAULTS_HEADER = 'x-mockrain-test-faults';

/** The cookie an app user's browser session lives in (auth mode `cookie` or `both`). Never the dashboard's own cookie name. */
export const APP_SESSION_COOKIE = 'mockrain_app_session';
/** The double-submit CSRF token that goes with the session cookie (readable by scripts, so they can echo it in `x-mockrain-csrf`). */
export const APP_CSRF_COOKIE = 'mockrain_app_csrf';
export const APP_CSRF_HEADER = 'x-mockrain-csrf';

/** The clock `{{now}}` shows in test mode (a fixed instant, so a test can assert on it). */
export const TEST_MODE_NOW = '2025-01-01T00:00:00.000Z';
/** The seed of random and fake values in test mode. */
export const TEST_MODE_SEED = 'mockrain-test-mode';

/** The longest delay, and the longest hold of the `timeout` preset. Nothing waits longer than this. */
export const MAX_DELAY_MS = 60_000;
export const MAX_TIMEOUT_MS = 120_000;
/** The `timeout` preset holds this long when the definition gives no `timeoutMs`. */
export const DEFAULT_TIMEOUT_MS = 30_000;

/** Response header names an endpoint, template or handler may not set: the server frames the message itself. */
export const FORBIDDEN_HEADERS = new Set(['content-length', 'transfer-encoding', 'connection', 'keep-alive', 'upgrade', 'te', 'trailer']);

/** The most rows a page of a `cursor` list holds. */
export const MAX_CURSOR_LIMIT = 100;

/** Query parameters of a table list with a meaning of their own; a field with one of these names cannot be filtered on. */
export const LIST_PARAMETERS: ReadonlySet<string> = new Set(['limit', 'skip', 'page', 'pageSize', 'sort', 'sortBy', 'order', 'q']);
