import { useMutation } from '@tanstack/react-query';
import { useId, useState, type SetStateAction } from 'react';

import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { Definition, EndpointDef, EndpointType } from '../api/types';
import { blankForm, changeType, endpointFrom, formFrom, newId, problemsOf, type EndpointForm } from '../lib/endpointForm';
import { mergeDraft, same } from '../hooks/draftMerge';
import { useKeptDraft } from '../hooks/useKeptDraft';
import { errorMessage } from '../lib/errors';
import { ErrorNote } from '../ui/bits';
import { focusView } from './focusView';
import { draftKeys, newRouteKey, type FormKept } from './drafts';
import { foldersOf } from './folders';
import { RouteFields } from './RouteFields';
import { RoutePreview } from './RoutePreview';
import { useSaveRoute } from './useSaveRoute';
import { Radio } from '../ui/controls';

/** The kinds a route can be, as Add shows them (E6): what each does, in a line. */
export const ROUTE_KINDS: readonly { value: EndpointType; label: string; help: string }[] = [
  { value: 'crud', label: 'Serve a table', help: 'List, get, create, update and delete records.' },
  { value: 'static', label: 'Fixed response', help: 'The JSON you write, an image or a document.' },
  { value: 'auth', label: 'Sign in users', help: 'Login, refresh, profile and the other sign-in steps.' },
  { value: 'users', label: 'Manage users', help: 'Add, update or read an app user.' },
  { value: 'upload', label: 'Accept uploads', help: 'Files go to Media.' },
  { value: 'download', label: 'Serve files', help: 'Sends a stored file back by its id.' },
  { value: 'handler', label: 'Run code', help: 'A JavaScript file decides the response.' },
  { value: 'graphql', label: 'GraphQL', help: 'Queries over your tables, or a schema you write.' },
  { value: 'websocket', label: 'WebSocket', help: 'Two-way messages with your app.' },
  { value: 'sse', label: 'Server events', help: 'A one-way stream (SSE).' },
  { value: 'inbox', label: 'Capture webhooks', help: 'Keeps every request that another service sends.' },
];

export type RouteFormMode = { kind: 'add' } | { kind: 'edit'; endpoint: EndpointDef } | { kind: 'copy'; endpoint: EndpointDef };

export interface RouteFormProps {
  backend: string;
  definition: Definition;
  mode: RouteFormMode;
  onCancel: () => void;
  /** After the route was saved, with its id. */
  onSaved: (id: string) => void;
  /** Opens Mock response of a saved route. */
  onOpenResponse?: () => void;
}

/**
 * Everything about a route itself (T17.W3c): its kind as tiles, then the fields of that kind, with an example of what
 * the app gets. Adds, edits or duplicates the route. Its responses are in Mock response.
 */
export function RouteForm({ backend, definition, mode, onCancel, onSaved, onOpenResponse }: RouteFormProps) {
  const api = useApi();
  const ids = useId();
  const collections = definition.collections ?? [];
  const endpoint = mode.kind === 'add' ? undefined : mode.endpoint;
  const editing = mode.kind === 'edit';
  const saved: EndpointForm =
    endpoint === undefined
      ? blankForm('crud', collections)
      : { ...formFrom(endpoint, collections), ...(mode.kind === 'copy' ? { path: `${endpoint.path}-copy` } : {}) };
  /** The edits wait here while another tab is open (T17.W3a). The screen drops them after a save or Cancel. */
  const [kept, setKept] = useKeptDraft<FormKept>(editing ? draftKeys(backend, mode.endpoint.id).form : newRouteKey(backend, endpoint?.id));
  const form = kept === null ? saved : mergeDraft(kept.base, kept.edited, saved);
  const setForm = (next: SetStateAction<EndpointForm>) => {
    setKept((existing) => {
      const now = existing === null ? saved : mergeDraft(existing.base, existing.edited, saved);
      return { base: saved, edited: typeof next === 'function' ? next(now) : next };
    });
  };
  const changed = kept !== null && !same(kept.base, kept.edited);
  const [shown, setShown] = useState(false);
  const saveRoute = useSaveRoute(backend, editing ? mode.endpoint.id : '');
  const problems = problemsOf(form);
  const problem = (field: string) => (shown ? problems.find((item) => item.field === field)?.message : undefined);

  /** The route as the form describes it now. JSON that cannot be read yet has no preview. */
  const described = problems.some(({ field }) => field === 'body' || field === 'onConnect') ? null : endpointFrom(form, endpoint?.id ?? 'new', endpoint);

  const save = useMutation({
    mutationFn: async (): Promise<string> => {
      if (editing) {
        await saveRoute((route) => {
          const now = kept === null ? form : mergeDraft(kept.base, kept.edited, formFrom(route, collections));
          const [wrong] = problemsOf(now);
          if (wrong !== undefined) throw new Error(wrong.message);
          return endpointFrom(now, route.id, route);
        });
        return mode.endpoint.id;
      }
      const existing = new Set((definition.endpoints ?? []).map((item) => item.id));
      const id = newId(form.method, form.path, existing);
      const made = endpointFrom(form, id, endpoint);
      // A copy is a new route of your own: it is not what an import made.
      await adminSend(api, backend, 'POST', '/endpoints', Object.fromEntries(Object.entries(made).filter(([key]) => key !== 'importedFrom')));
      return id;
    },
    onSuccess: onSaved,
  });

  const pickKind = (type: EndpointType) => {
    setForm((current) => (current.type === type ? current : changeType(current, type, collections)));
  };

  return (
    <form
      className="mocks-form"
      aria-label={editing ? `Edit ${mode.endpoint.method} ${mode.endpoint.path}` : mode.kind === 'copy' ? 'Duplicate route' : 'New route'}
      onSubmit={(event) => {
        event.preventDefault();
        setShown(true);
        if (problems.length === 0 && !save.isPending) save.mutate();
      }}
    >
      <fieldset className={editing ? 'mocks-kinds compact' : 'mocks-kinds'}>
        <legend className="mocks-label">What should it do?</legend>
        {ROUTE_KINDS.map((kind) => (
          <label key={kind.value} className="mocks-kind">
            <Radio
              id={`${ids}-kind-${kind.value}`}
              name={`${ids}-kind`}
              value={kind.value}
              checked={form.type === kind.value}
              aria-labelledby={`${ids}-kind-${kind.value}-name`}
              aria-describedby={`${ids}-kind-${kind.value}-help`}
              onChange={() => { pickKind(kind.value); }}
            />
            <b id={`${ids}-kind-${kind.value}-name`}>{kind.label}</b>
            <span id={`${ids}-kind-${kind.value}-help`} className={editing ? 'sr-only' : undefined}>{kind.help}</span>
          </label>
        ))}
      </fieldset>
      {editing && form.type !== mode.endpoint.type ? <p className="warning">Saving with another kind drops the settings of the old kind. The responses stay.</p> : null}
      {mode.kind === 'copy' && form.scenarios.length > 0 ? <p className="mocks-muted">The copy gets the responses of this route too.</p> : null}
      <div className="mocks-form-fields">
        <RouteFields
          backend={backend}
          form={form}
          setForm={setForm}
          problem={problem}
          collections={collections}
          templates={definition.responseTemplates ?? {}}
          folders={foldersOf(definition.endpoints ?? []).map((folder) => folder.name)}
          {...(editing ? { editing: mode.endpoint } : {})}
          {...(onOpenResponse === undefined ? {} : { onOpenResponse })}
          preview={<RoutePreview backend={backend} definition={definition} route={described} />}
        />
      </div>
      <ErrorNote error={save.error === null ? null : errorMessage(save.error)} />
      <div className="mocks-form-foot" data-edited={!editing || changed}>
        {shown && problems.length > 0 ? (
          <span className="mocks-muted" role="status">
            {problems.length === 1 ? '1 field needs a fix.' : `${String(problems.length)} fields need a fix.`}
          </span>
        ) : null}
        <span className="mocks-form-buttons">
          {editing ? (
            !changed ? null : <button type="button" onClick={(event) => { focusView(event.currentTarget); onCancel(); }}>Discard</button>
          ) : (
            <button type="button" onClick={onCancel}>Cancel</button>
          )}
          <button type="submit" className="primary">
            {editing ? 'Save route' : 'Add route'}
          </button>
        </span>
      </div>
    </form>
  );
}
