import type { DataPage, Definition, EndpointDef, RequestEntry } from '../api/types';
import { useAdminQuery } from '../hooks/lb';
import { normalExample, wrapped } from './example';

/** How many rows of the table an example is made from. */
const ROWS = 50;

/** An example of Normal, as the app gets it. `undefined` when nothing is known yet. */
export function useNormalExample(backend: string, endpoint: EndpointDef, definition: Definition, entries: readonly RequestEntry[]) {
  const table = endpoint.type === 'crud' && (definition.collections ?? []).some((item) => item.name === endpoint.collection) ? endpoint.collection : null;
  const page = useAdminQuery<DataPage>(backend, `/data/${encodeURIComponent(table ?? '')}?limit=${String(ROWS)}`, { enabled: table !== null });
  const body = entries.findLast((entry) => entry.matchedBy === 'normal' && entry.res.truncated !== true && entry.res.body !== undefined)?.res.body;
  const made = normalExample(endpoint, { ...(page.data === undefined ? {} : { rows: page.data.rows, total: page.data.total }), last: body });
  // What was sent has the wrapper of the backend already.
  return { example: made === undefined || made === body ? made : wrapped(definition, endpoint, made), error: page.error };
}
