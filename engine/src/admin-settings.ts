import type { AdminRoute } from './admin.ts';
import { jsonReply, problemReply, readJson, type Reply } from './http.ts';
import type { Manager, RawDefinition } from './manager.ts';

/** The keys of `backend.json` each settings page owns. A PUT replaces all of them: older clients can omit newer settings. */
export const SETTINGS_PAGES = {
  network: ['network', 'latency', 'testMode', 'listenOnNetwork', 'publicAccess'],
  responses: ['invalidStatus', 'responses', 'responseTemplates'],
  faults: ['faults', 'cors'],
  proxy: ['proxy'],
} as const;
type Page = keyof typeof SETTINGS_PAGES;

const asObject = (value: unknown): Record<string, unknown> | undefined => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined);

/**
 * Admin routes for Settings → Network, Responses, Faults and Proxy. They read and write the same `backend.json` keys the
 * definition holds, but through a route of their own so the role table can ask for the admin role and the audit log
 * names the page that changed (`PUT /settings/network`).
 */
export function adminSettingsRoutes(manager: Manager, errorReply: (error: unknown) => Reply): AdminRoute[] {
  const read = (page: Page): Reply => {
    const definition = manager.definition() as Record<string, unknown>;
    if (page === 'network') {
      definition.listenOnNetwork ??= true;
      definition.publicAccess ??= 'open';
    }
    const found = Object.fromEntries(SETTINGS_PAGES[page].filter((key) => definition[key] !== undefined).map((key) => [key, definition[key]]));
    const login = page === 'responses' ? asObject(definition.auth)?.loginFailureStatus : undefined;
    return jsonReply(200, login === undefined ? found : { ...found, loginFailureStatus: login });
  };
  const write = (page: Page): AdminRoute['handler'] => async (ctx) => {
    const parsed = readJson(ctx);
    if (!parsed.ok) return parsed.reply;
    const body = asObject(parsed.value);
    if (body === undefined) return problemReply(400, { detail: 'Send a JSON object.' });
    const keys: readonly string[] = SETTINGS_PAGES[page];
    // `loginFailureStatus` belongs to the statuses of this page, though it lives inside `auth`.
    const allowed = page === 'responses' ? [...keys, 'loginFailureStatus'] : keys;
    const unknown = Object.keys(body).find((key) => !allowed.includes(key));
    if (unknown !== undefined) return problemReply(400, { detail: `"${unknown}" is not a ${page} setting. Use ${allowed.join(', ')}.` });
    try {
      await manager.edit((draft: RawDefinition) => {
        const target = draft as Record<string, unknown>;
        for (const key of keys) {
          if (key === 'invalidStatus') {
            // Older clients omit this field. Only an explicit null resets the default.
            if (body[key] === undefined) continue;
            if (body[key] === null) {
              delete target[key];
              continue;
            }
          }
          if (body[key] === undefined && (key === 'listenOnNetwork' || key === 'publicAccess')) continue;
          if (body[key] === undefined) delete target[key];
          else target[key] = body[key];
        }
        // Left out it keeps its value, as `invalidStatus` does, and null resets it.
        const { loginFailureStatus: login } = body;
        if (login === null) delete asObject(target.auth)?.loginFailureStatus;
        else if (login !== undefined) target.auth = { ...asObject(target.auth), loginFailureStatus: login };
      });
      return read(page);
    } catch (error) {
      return errorReply(error);
    }
  };
  return (Object.keys(SETTINGS_PAGES) as Page[]).flatMap((page) => [
    { method: 'GET', pattern: `/settings/${page}`, handler: () => read(page) },
    { method: 'PUT', pattern: `/settings/${page}`, handler: write(page) },
  ]);
}
