import type { CollectionDef, EndpointDef } from '../api/types';
import { mergeDraft, same } from '../hooks/draftMerge';
import { endpointFrom, formFrom, problemsOf, type EndpointForm } from '../lib/endpointForm';
import { headerProblem, mergeRequest, parseExample, requestFields, withDraft, type RequestKept } from './request';
import { renamesOf } from './oneResponse';
import { canonical, draftOf, mergeResponses, responseProblems, withResponses, type ResponsesDraft } from './responses';

/** `base` is what the edits started from, so a change saved elsewhere since is not overwritten. */
export type FormKept = Readonly<{ base: EndpointForm; edited: EndpointForm }>;
export type ResponsesKept = Readonly<{ base: ResponsesDraft; edited: ResponsesDraft }>;
/** The unsaved edits of one route, by the view that edits them. */
export type RouteDrafts = Readonly<{ form: FormKept | null; request: RequestKept | null; responses: ResponsesKept | null }>;
/** The view where a part of a route is edited: its form, its description, or its responses. */
export type EditedView = 'settings' | 'rules' | 'mock';

/** Where `useKeptDraft` keeps them. A folder on Windows has a colon, so a key is made and never taken apart. */
export const draftKeys = (backend: string, id: string) => ({
  form: `form:${backend}:${id}`,
  request: `request:${backend}:${id}`,
  responses: `responses:${backend}:${id}`,
});

/** The draft of a route that does not exist yet: a new one, or a copy of another. */
export const newRouteKey = (backend: string, copyOf?: string): string => (copyOf === undefined ? `add:${backend}` : `copy:${backend}:${copyOf}`);

/**
 * The route with all its unsaved edits, for one save (T17.W3a). Each part goes on top of the one before, so a path from
 * the form and a status from Responses are both kept. When an edit cannot be saved: the view that has it, and why.
 */
export function applyDrafts(
  endpoint: EndpointDef,
  { form, request, responses }: RouteDrafts,
  collections: CollectionDef[],
): Readonly<{ endpoint: EndpointDef }> | Readonly<{ view: EditedView; problem: string }> {
  let next = endpoint;
  if (form !== null) {
    const edited = mergeDraft(form.base, form.edited, formFrom(next, collections));
    const [problem] = problemsOf(edited);
    if (problem !== undefined) return { view: 'settings', problem: problem.message };
    next = endpointFrom(edited, next.id, next);
  }
  if (request !== null) {
    const { signIn, headers, example } = mergeRequest(request, next);
    const parsed = parseExample(example);
    const problem = headerProblem(headers, signIn) ?? (parsed !== undefined && 'error' in parsed ? 'The example body is not valid JSON.' : null);
    if (problem !== null) return { view: 'rules', problem };
    next = withDraft(next, { signIn, headers, example: parsed !== undefined && 'value' in parsed ? parsed.value : undefined });
  }
  if (responses !== null) {
    const merged = mergeResponses(responses.base, responses.edited, draftOf(next));
    // A response with a new name keeps the ones that hand over to it.
    const renamed = new Map(renamesOf(responses));
    const edited = { ...merged, items: merged.items.map((item) => (item.then === null ? item : { ...item, then: { ...item.then, scenario: renamed.get(item.then.scenario) ?? item.then.scenario } })) };
    const [problem] = responseProblems(edited);
    if (problem !== undefined) return { view: 'mock', problem };
    next = withResponses(next, edited);
  }
  return { endpoint: next };
}

/** Whether the route was saved again after these edits began, in a part that they edit. */
export function isBehind(endpoint: EndpointDef, { form, request, responses }: RouteDrafts, collections: CollectionDef[]): boolean {
  return (
    (form !== null && !same(form.base, formFrom(endpoint, collections))) ||
    (request !== null && !same(request.base, requestFields(endpoint))) ||
    (responses !== null && canonical(responses.base) !== canonical(draftOf(endpoint)))
  );
}
