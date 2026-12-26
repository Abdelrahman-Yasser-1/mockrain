import { useCallback } from 'react';

import { adminGet, adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { Definition, EndpointDef } from '../api/types';

export const ROUTE_GONE = 'This route is not in the backend any more. Somebody removed it.';

/**
 * Saves a change of a route (T17.W3c). The route is read again first and `change` goes on top of it, because an editor,
 * an agent or another window can have saved the file since this screen read it. So a save never puts an old value back.
 */
export function useSaveRoute(backend: string, id: string) {
  const api = useApi();
  return useCallback(
    async (change: (route: EndpointDef) => EndpointDef): Promise<{ before: EndpointDef; after: EndpointDef }> => {
      const { endpoints = [] } = await adminGet<Definition>(api, backend, '/definition');
      const before = endpoints.find((item) => item.id === id);
      if (before === undefined) throw new Error(ROUTE_GONE);
      const after = change(before);
      if (JSON.stringify(after) !== JSON.stringify(before)) await adminSend(api, backend, 'PUT', `/endpoints/${encodeURIComponent(id)}`, after);
      return { before, after };
    },
    [api, backend, id],
  );
}
