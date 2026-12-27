import type { AdminRoute } from './admin.ts';
import type { Engine } from './engine.ts';
import { jsonReply, problemReply, readJson } from './http.ts';
import type { FilePreview } from './shared/admin-api.ts';

/** A path on this backend, with its query. One that starts with `//` names another host, and URL cannot read every such path. */
const isCallPath = (path: string): boolean => path.startsWith('/') && !path.startsWith('//') && URL.canParse(path, 'http://local');

/**
 * What a route would send for a `file` that is not saved (T17.X2): its name, type, length and, for an image, the
 * picture. `path` is the address of the call that the app would make, so the preview is the file that this call gets.
 * Nothing is logged, counted or saved.
 */
export function adminFileRoutes(engine: Engine): AdminRoute[] {
  return [
    {
      method: 'POST',
      pattern: '/files/preview',
      handler: async (ctx) => {
        const parsed = readJson(ctx);
        if (!parsed.ok) return parsed.reply;
        const { endpointId, method, path, file } = (typeof parsed.value === 'object' && parsed.value !== null ? parsed.value : {}) as Record<string, unknown>;
        if (typeof endpointId !== 'string' || typeof path !== 'string' || !isCallPath(path)) {
          return problemReply(400, { detail: 'Send { "endpointId", "path", "file" }, with the path of a call to this endpoint.' });
        }
        const made = await engine.previewFile(endpointId, { method: typeof method === 'string' ? method : 'GET', path }, file);
        return made === undefined ? problemReply(404, { detail: `No endpoint ${endpointId}.` }) : jsonReply(200, made satisfies FilePreview);
      },
    },
  ];
}
