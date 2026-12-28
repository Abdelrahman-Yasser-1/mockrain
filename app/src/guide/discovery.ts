import { BRAND } from '../brand';
import { CHECKLIST, type ShowTarget } from './checklist';
import type { PictureId } from './releasePictures';
import type { UsageFlag } from './usage';

/** "Did you know" suggestions for Home (A8, T17.J6), in the order they are offered. Each names the flag that means "tried". */
export const SUGGESTIONS: readonly Readonly<{ flag: UsageFlag; text: string; target: ShowTarget }>[] = [
  { flag: 'switch-scenario', text: 'A route can send another response only when the request matches, for example when Authorization is missing. Conditions in Mock response does it.', target: { page: 'scenario-conditions', place: 'mocks' } },
  { flag: 'save-as-scenario', text: 'Any response in Requests can be saved on a route, so your app gets the same response from your backend.', target: { page: 'requests', place: 'runner' } },
  { flag: 'simulate-offline', text: 'Offline in Simulate closes every connection, so you can see what your app does with no network.', target: { page: 'recipe-offline-slow', place: 'simulate' } },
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
 * What each release has, newest first (A8, T17.K4). `version` names the release and marks it as seen. The owner adds the
 * `date` on the day of the release. Only list what is built. A `picture` is in `assets/whats-new/`, in both tones.
 */
export type ReleaseItem = Readonly<{ title: string; text: string; page?: string; picture?: Readonly<{ id: PictureId; shows: string }> }>;
export type Release = Readonly<{ version: string; date?: string; summary?: string; items: readonly ReleaseItem[] }>;
export const RELEASES: readonly Release[] = [
  {
    version: '1.0',
    summary: `The first release. ${BRAND.product.name} runs a backend on your computer, so you can build and test your app before the real one is ready.`,
    items: [
      {
        title: 'Show an error in one click',
        text: 'Active response sits above every route. Choose Not found, Rate limited, Server error or one of your own, and your app gets it on its next call. Undo puts it back.',
        page: 'recipe-error-states',
        picture: { id: 'error', shows: 'A route with Server error as its active response, and the error that it sends' },
      },
      {
        title: 'Answer with an image or a document',
        text: `In Mock response, choose An image or A document. ${BRAND.product.name} makes the picture, PDF, Word, CSV or text file, with your size and words.`,
        page: 'response-files',
        picture: { id: 'file', shows: 'Mock response with An image chosen, its format and size, and a preview' },
      },
      {
        title: 'See every call',
        text: 'Traffic says where a call came from and why it got its response. Send again repeats it, and Save as response keeps the answer on its route.',
        page: 'traffic',
        picture: { id: 'traffic', shows: 'An open call in Traffic, with its request beside its response' },
      },
      {
        title: 'Test a bad network',
        text: 'Simulate makes answers slow, lets some calls fail or closes every connection. While it is on, the header says so.',
        page: 'recipe-offline-slow',
        picture: { id: 'simulate', shows: 'Simulate with Slow 3G as the network, and the header that says so' },
      },
      { title: 'Start from what you have', text: 'Begin with a sample backend, or choose Import a file in Routes: OpenAPI, Postman, Insomnia, Bruno, Mockoon or HAR. cURL commands work too.', page: 'import-collections' },
      { title: 'Data that stays', text: 'Data has the tables that your app reads and changes, and the people who can sign in. It is all still there after a restart.', page: 'data' },
      { title: 'Connect any app', text: 'Connect has the address for this computer, a simulator, an emulator or a phone on your Wi-Fi, with code to copy.', page: 'connect' },
      { title: 'Let an AI agent help', text: 'In the desktop app, Agents connects Claude Code, Codex or Cursor. They can change your routes, and you can undo each batch of changes.', page: 'ai-agents' },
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
