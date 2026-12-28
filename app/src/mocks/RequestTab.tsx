import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import type { Definition, EndpointDef, RequestEntry } from '../api/types';
import { useToast } from '../components/Toast';
import { errorMessage } from '../lib/errors';
import { inferSchema } from '../lib/jsonForm';
import { JsonEditor } from '../ui/JsonEditor';
import { same } from '../hooks/draftMerge';
import { useKeptDraft } from '../hooks/useKeptDraft';
import { focusView } from './focusView';
import { draftKeys } from './drafts';
import { useRequestRules } from './useRequestRules';
import { LastRequest, problemsIn, wrongIn } from './LastRequest';
import { collectionRows, crudTakesBody, mergeRequest, paramRows, parseExample, pathParams, requestFields, requestProblem, schemaRows, typedSchema, withDraft, type BrokenRule, type HeaderRow, type RequestFields, type RequestKept } from './request';
import { hasFields, schemaFrom, shapeOf, type Shape } from './requestShape';
import { FieldEditor, FieldTable, RouteSwitch } from './RuleFields';
import { useSaveRoute } from './useSaveRoute';
import { Glyph } from '../ui/Glyph';

const RULES: readonly (readonly [BrokenRule, (backend: string, status: string) => string])[] = [
  ['inherit', (backend) => `As the backend: ${backend}`],
  ['log', () => 'Respond as usual and note it'],
  ['reject', (_backend, status) => `Refuse it with ${status}`],
];

/**
 * Rules (E2, T17.W3c): what a request must look like, with what the last one got wrong. A route with a fixed response
 * has its rules edited here: path, query, headers, sign-in, body, and what happens to a request that breaks one. The
 * other kinds have rules of their own, from their table or their built-in body.
 */
export function RequestTab({
  backend,
  endpoint,
  definition,
  last,
  canWrite,
  onSaved,
  onOpenTable,
}: {
  backend: string;
  endpoint: EndpointDef;
  definition: Definition;
  /** The last request to this route in the log. */
  last: RequestEntry | undefined;
  canWrite: boolean;
  onSaved: () => Promise<void>;
  onOpenTable?: (collection: string) => void;
}) {
  const saveRoute = useSaveRoute(backend, endpoint.id);
  const { addToast } = useToast();
  /** `base` is what the edits started from, so a sign-in or header change saved elsewhere since is not overwritten. */
  const [kept, setKept] = useKeptDraft<RequestKept>(draftKeys(backend, endpoint.id).request);
  const nextKey = useRef(0);
  const describes = endpoint.type === 'static';
  const editable = canWrite && describes;
  const current = requestFields(endpoint);
  const fields = mergeRequest(kept, endpoint);
  const { signIn, headers, example } = fields;
  /** Records one field's edit, keeping the base the first edit froze, so the merge can tell a real change apart. */
  const edit = (patch: Partial<RequestFields>): void => {
    setKept((existing) => ({ base: existing?.base ?? current, edits: { ...(existing?.edits ?? {}), ...patch } }));
  };
  const parsed = parseExample(example);
  const exampleError = parsed !== undefined && 'error' in parsed;
  const problem = requestProblem(fields);
  const dirty = problem !== null || !same(withDraft(endpoint, fields), endpoint);
  const route = `${endpoint.method} ${endpoint.path}`;
  useEffect(() => {
    // Drop the draft once the edits no longer differ from the route as it is saved, so nothing lingers.
    if (kept !== null && !dirty) setKept(null);
  });

  const save = useMutation({
    mutationFn: () =>
      saveRoute((now) => {
        const edited = mergeRequest(kept, now);
        const wrong = requestProblem(edited);
        if (wrong !== null) throw new Error(wrong);
        return withDraft(now, edited);
      }),
    onSuccess: async () => {
      await onSaved();
      setKept(null);
      addToast({ message: `Saved the request of ${route}.` });
    },
  });

  const setHeaders = (rows: HeaderRow[]) => {
    edit({ headers: rows });
  };
  const change = (row: HeaderRow, patch: Partial<HeaderRow>) => {
    setHeaders(headers.map((item) => (item.key === row.key ? { ...item, ...patch } : item)));
  };
  const addHeader = () => {
    // Kept edits can already hold a `new1` from before this screen opened again.
    do nextKey.current += 1;
    while (headers.some((row) => row.key === `new${String(nextKey.current)}`));
    setHeaders([...headers, { key: `new${String(nextKey.current)}`, name: '', example: '', required: false }]);
  };

  const params = paramRows(endpoint);
  const query = schemaRows(endpoint.type === 'static' ? endpoint.request?.query : undefined);
  const problems = last === undefined ? [] : problemsIn(last, endpoint);
  const wrong = { params: wrongIn(problems, 'params'), query: wrongIn(problems, 'query'), body: wrongIn(problems, 'body'), headers: wrongIn(problems, 'headers') };
  const collections = definition.collections ?? [];
  const refused = String(definition.invalidStatus ?? 400);
  const bodySchema = schemaFrom(fields.body);
  // The names of the path params come from the path, so a param without a rule gets one when it is edited.
  const typed = new Map(fields.params.rows.map((row) => [row.name, row]));
  const names = pathParams(endpoint.path);
  const pathShape: Shape = { ...fields.params, rows: names.map((name, index) => typed.get(name) ?? { key: `p${String(index)}`, name, type: 'string', required: true, example: '', schema: { type: 'string' } }) };
  const rule = (label: string, key: 'missingHeaders' | 'invalidRequests') => (
    <label className="mocks-field">
      <span>{label}</span>
      <select value={fields[key]} disabled={!editable} onChange={(event) => { edit({ [key]: event.target.value as BrokenRule }); }}>
        {RULES.map(([value, words]) => <option key={value} value={value}>{words(definition[key] === 'reject' ? `refuse it with ${refused}` : 'respond as usual and note it', refused)}</option>)}
      </select>
    </label>
  );
  const collection = endpoint.type === 'crud' ? collections.find((item) => item.name === endpoint.collection) : undefined;
  const builtin = useRequestRules(backend, endpoint);
  const bodyRows = endpoint.type === 'crud' ? collectionRows(endpoint, collection) : schemaRows(endpoint.type === 'static' ? endpoint.request?.body : builtin?.schema);

  return (
    <div className="mocks-request">
      <LastRequest entry={last} problems={problems} />
      <div className="mocks-request-col">
        <h3 className="mocks-label">Query</h3>
        {editable ? (
          <FieldEditor shape={fields.query} label="Query" what="query param" wrong={wrong.query} onChange={(next) => { edit({ query: next }); }} />
        ) : query.length === 0 ? (
          <p className="mocks-muted">No query params.</p>
        ) : (
          <FieldTable rows={query} label="Query" nameTitle="Name" wrong={wrong.query} showExample />
        )}

        <h3 className="mocks-label">Headers</h3>
        <table className="mocks-table" aria-label="Headers">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Example</th>
              <th scope="col">Required</th>
              {editable ? <th scope="col"><span className="signal-sr-only">Remove</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {signIn ? (
              <tr className="inherit">
                <td className="k">
                  Authorization <span className="mocks-badge">inherited</span>
                </td>
                <td className="v">Bearer {'{{token}}'}</td>
                <td>
                  <RouteSwitch on label="Authorization required, set by Needs sign-in" locked />
                </td>
                {editable ? <td /> : null}
              </tr>
            ) : null}
            {headers.map((row, index) => (
              <tr key={row.key}>
                {editable ? (
                  <>
                    <td>
                      <input aria-label={`Header ${String(index + 1)} name`} value={row.name} placeholder="Name" onChange={(event) => { change(row, { name: event.target.value }); }} />
                      {wrong.headers.has(row.name.trim()) ? <span className="mocks-wrong">{wrong.headers.get(row.name.trim())}</span> : null}
                    </td>
                    <td>
                      <input aria-label={`Header ${String(index + 1)} example`} value={row.example} placeholder="Example" onChange={(event) => { change(row, { example: event.target.value }); }} />
                    </td>
                  </>
                ) : (
                  <>
                    <td className="k">{row.name}</td>
                    <td className="v">{row.example}</td>
                  </>
                )}
                <td>
                  <RouteSwitch on={row.required} label={`${row.name.trim() === '' ? `Header ${String(index + 1)}` : row.name} required`} {...(editable ? { onChange: (on: boolean) => { change(row, { required: on }); } } : {})} />
                </td>
                {editable ? (
                  <td>
                    <button
                      type="button"
                      className="mocks-icon"
                      aria-label={`Remove ${row.name.trim() === '' ? `header ${String(index + 1)}` : row.name}`}
                      onClick={() => { setHeaders(headers.filter((item) => item.key !== row.key)); }}
                    >
                      <Glyph name="close" />
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
            {!signIn && headers.length === 0 && !editable ? (
              <tr>
                <td colSpan={3} className="mocks-muted">No request headers.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
        {editable ? (
          <button type="button" className="mocks-add-row" onClick={addHeader}>
            <Glyph name="plus" /> Add header
          </button>
        ) : null}

        <div className="mocks-signin">
          <RouteSwitch on={signIn} label="Needs sign-in" {...(canWrite ? { onChange: (on: boolean) => { edit({ signIn: on }); } } : {})} />
          <span aria-hidden="true">Needs sign-in</span>
          <span className="mocks-muted">adds a required Authorization header</span>
        </div>
        {describes ? (
          <>
            <h3 className="mocks-label">When a request breaks these rules</h3>
            {rule('When a header is missing', 'missingHeaders')}
            {rule('When a field is wrong or missing', 'invalidRequests')}
          </>
        ) : null}
      </div>

      <div className="mocks-request-col">
        <h3 className="mocks-label">Path params</h3>
        {params.length === 0 ? (
          <p className="mocks-muted">
            None in <span className="mocks-mono">{endpoint.path}</span>.
          </p>
        ) : (
          <>
            {editable ? <FieldEditor shape={pathShape} label="Path params" what="path param" wrong={wrong.params} fixed onChange={(next) => { edit({ params: next }); }} /> : <FieldTable rows={params} label="Path params" nameTitle="Name" wrong={wrong.params} locked />}
            <p className="mocks-muted">From :name in the path. Rename the path to change them.</p>
          </>
        )}

        <div className="mocks-body-head">
          <h3 className="mocks-label">Body</h3>
          {endpoint.type === 'crud' && onOpenTable !== undefined ? (
            <button type="button" className="mocks-link" title={`Open the ${endpoint.collection} table in Data`} onClick={() => { onOpenTable(endpoint.collection); }}>
              Fields from <u>{endpoint.collection}</u> →
            </button>
          ) : null}
        </div>
        {describes ? (
          <div className="mocks-editor">
            <div className="mocks-editor-tool">
              <span className="mocks-muted">Example body · Send starts with it</span>
              {parsed === undefined ? null : (
                <span className={exampleError ? 'mocks-chip failed' : 'mocks-chip healthy'}>{exampleError ? 'not valid JSON' : 'valid JSON'}</span>
              )}
            </div>
            <JsonEditor
              label="Example body"
              value={example}
              onChange={(value) => { edit({ example: value }); }}
              schema={endpoint.request?.body}
              saved={current.example}
              height={150}
              invalid={exampleError}
              readOnly={!editable}
            />
          </div>
        ) : null}
        {endpoint.type === 'crud' && !crudTakesBody(endpoint) ? <p className="mocks-muted">No body: this route reads only its path and query.</p> : null}
        {endpoint.type === 'crud' && crudTakesBody(endpoint) && collection === undefined ? (
          <p className="mocks-muted">The {endpoint.collection} table does not exist.</p>
        ) : null}
        {builtin === null ? null : (
          <>
            <p className="mocks-muted">
              Built-in rules of this route. {builtin.required ? 'A body is required.' : 'The body is optional.'}
            </p>
            {builtin.example === undefined ? null : (
              <div className="mocks-editor">
                <div className="mocks-editor-tool">
                  <span className="mocks-muted">Example body · Send starts with it</span>
                </div>
                <JsonEditor label="Example body" value={JSON.stringify(builtin.example, null, 2)} onChange={() => undefined} schema={builtin.schema} height={120} readOnly />
              </div>
            )}
          </>
        )}
        {endpoint.type !== 'crud' && !describes && builtin === null ? <p className="mocks-muted">No body rules: anything is accepted.</p> : null}
        {editable ? (
          <>
            <h3 className="mocks-label">Body fields</h3>
            {hasFields(fields.body) ? <FieldEditor shape={fields.body} label="Body fields" what="body field" wrong={wrong.body} onChange={(next) => { edit({ body: next, bodyText: null }); }} /> : <p className="mocks-muted">The body is not a list of fields. Its JSON Schema below has the rules.</p>}
            {parsed !== undefined && 'value' in parsed && bodySchema === undefined ? (
              <button type="button" className="mocks-add-row" onClick={() => { edit({ body: shapeOf(inferSchema(parsed.value)), bodyText: null }); }}>Make the fields from the example</button>
            ) : null}
            <div className="mocks-signin">
              <RouteSwitch on={fields.bodyRequired} label="A body is required" onChange={(on) => { edit({ bodyRequired: on }); }} />
              <span aria-hidden="true">A body is required</span>
              {bodySchema === undefined ? <span className="mocks-muted">is checked once the body has a field</span> : null}
            </div>
            <details>
              <summary>Edit the body rules as JSON Schema</summary>
              <JsonEditor label="JSON Schema of the body" value={fields.bodyText ?? (bodySchema === undefined ? '' : JSON.stringify(bodySchema, null, 2))} onChange={(text) => { edit(typedSchema(text)); }} height={180} invalid={fields.bodyText !== null && !('body' in typedSchema(fields.bodyText))} />
            </details>
          </>
        ) : bodyRows.length === 0 ? null : (
          <>
            <h3 className="mocks-label">Body fields</h3>
            <FieldTable rows={bodyRows} label="Body fields" nameTitle="Field" wrong={wrong.body} />
          </>
        )}
      </div>

      {canWrite && (dirty || save.isPending) ? (
        <div className="mocks-save" role="group" aria-label="Unsaved request changes">
          {problem === null ? null : <p className="mocks-error" role="alert">{problem}</p>}
          {save.error === null ? null : <p className="mocks-error" role="alert">{errorMessage(save.error)}</p>}
          {signIn === (endpoint.auth === 'bearer') ? null : (
            <p className="mocks-muted">Sign-in becomes {signIn ? 'required' : 'not required'}.</p>
          )}
          <span className="mocks-muted">Unsaved changes</span>
          <button type="button" disabled={save.isPending} onClick={(event) => { focusView(event.currentTarget); setKept(null); save.reset(); }}>
            Discard
          </button>
          <button type="button" className="primary" disabled={save.isPending || problem !== null} onClick={(event) => { focusView(event.currentTarget); save.mutate(); }}>
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
