import { CHECKLIST, type ShowTarget } from './checklist';
import type { UsageFlag } from './usage';

/** "Did you know" suggestions for Home (A8, T17.J6), in the order they are offered. Each names the flag that means "tried". */
export const SUGGESTIONS: readonly Readonly<{ flag: UsageFlag; text: string; target: ShowTarget }>[] = [
  { flag: 'switch-scenario', text: 'A scenario can answer only when the request matches, for example when Authorization is missing. Open a route\'s Responses to try it.', target: { page: 'scenario-conditions', place: 'mocks' } },
  { flag: 'save-as-scenario', text: 'Any response in Requests can be saved as a scenario, so your app gets the same response from the mock.', target: { page: 'requests', place: 'runner' } },
  { flag: 'simulate-offline', text: 'Offline in Settings closes every connection, so you can see what your app does with no network.', target: { page: 'settings', place: 'settings' } },
  { flag: 'env-secret', text: 'An environment secret is kept out of the project folder, so saved requests can go into git without it.', target: { page: 'requests', place: 'runner' } },
  { flag: 'mcp', text: 'Claude, Codex or Cursor can change your mocks over MCP, and each batch of changes is one click to undo.', target: { page: 'ai-agents', area: 'agents' } },
  { flag: 'export-openapi', text: 'Routes can export the backend as an OpenAPI file for your API docs or another tool.', target: { page: 'export-backend', place: 'mocks' } },
];

const built = new Set(CHECKLIST.flatMap((level) => level.items).filter((item) => item.built).map((item) => item.flag));
export const suggestionId = (flag: UsageFlag) => `did-you-know-${flag}`;

/** The one suggestion to show: the first built feature not tried and not dismissed, or none. */
export function pickSuggestion(used: ReadonlySet<UsageFlag>, dismissed: readonly string[]) {
  return SUGGESTIONS.find((item) => built.has(item.flag) && !used.has(item.flag) && !dismissed.includes(suggestionId(item.flag))) ?? null;
}

/**
 * What changed, newest first (A8). `version` names the release and marks it as seen; until K4 writes 1.0's entry the
 * releases have a name and a date instead of a number. Only list what has shipped.
 */
export type ReleaseItem = Readonly<{ title: string; text: string; page?: string }>;
export type Release = Readonly<{ version: string; date?: string; summary?: string; items: readonly ReleaseItem[] }>;
export const RELEASES: readonly Release[] = [
  {
    version: 'Studio 2',
    date: '2026-12-22',
    summary: 'A new look, and quicker ways to see how your app handles a bad response.',
    items: [
      { title: 'Switch a response in one click', text: 'Active response sits above every route. Pick Not found, Rate limited, Server error or one of your own scenarios, and your app gets it on its next request. Undo puts it back.', page: 'endpoints' },
      { title: 'Test a response before you save it', text: 'Test response sends the scenario you are editing and shows its status, time and body. Your app keeps getting the saved one.', page: 'endpoints' },
      { title: 'Find a route faster', text: 'Filter the list by words, method or last status. Each row shows the response your app gets and its delay.', page: 'endpoints' },
      { title: 'Simulate has its own place', text: 'Slow networks, failures, offline and test mode are together in Simulate, out of Settings. While something is simulated, the header says what.', page: 'settings' },
      { title: 'More room for your work', text: 'A narrow bar names every place, and More has the rest. The header shows your backend with its state and switches to another. The line at the bottom counts the calls and shows the delay.', page: 'home' },
      { title: 'Unsaved edits wait for you', text: 'Settings and a route\'s Request and Responses keep what you typed while you look at another place. Closing the app still drops it.', page: 'settings' },
      { title: 'Settings save again on new backends', text: 'Allowed origins such as http://localhost:* were marked as wrong, which blocked Save in every section. They now work, and Check an origin understands them.', page: 'settings' },
    ],
  },
];
export const WHATS_NEW_SEEN = 'mockrain.whatsnew.seen';

/**
 * The releases to show after an update, once per version. A first launch shows nothing and remembers the newest
 * version (with no notes yet it remembers an empty one), so the next version with notes is shown to that user.
 */
export function releasesToShow(releases: readonly Release[], seen: string | null): readonly Release[] {
  if (seen === null || releases.length === 0) return [];
  const at = releases.findIndex((release) => release.version === seen);
  return at === -1 ? releases.slice(0, 1) : releases.slice(0, at);
}
export function readSeen(): string | null {
  try { return localStorage.getItem(WHATS_NEW_SEEN); } catch { return null; }
}
export function saveSeen(releases: readonly Release[]): void {
  try { localStorage.setItem(WHATS_NEW_SEEN, releases[0]?.version ?? ''); } catch { /* It shows again next launch. */ }
}
