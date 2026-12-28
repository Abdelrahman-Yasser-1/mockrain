import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';

import type { EndpointDef, UsersPage } from '../api/types';
import { KeyValueTable, type KeyValueLabels } from '../components/KeyValueTable';
import { NamedValues } from '../components/NamedValues';
import { maskToken } from '../content/users';
import { useAdminQuery } from '../hooks/lb';
import { errorMessage } from '../lib/errors';
import { JsonEditor } from '../ui/JsonEditor';
import { focusView } from './focusView';
import { paramNames } from './call';
import { paramRows } from './request';
import { newKey } from './responses';
import type { RouteCall } from './useRouteCall';
import { Glyph } from '../ui/Glyph';

const labels = (table: string, one: string): KeyValueLabels => ({
  table,
  enabled: `Send ${one.toLowerCase()}`,
  key: `${one} name`,
  value: `${one} value`,
  description: 'Note',
  add: `Add ${one.toLowerCase()}`,
  rowMenu: `${one} actions`,
  delete: 'Remove',
  bulk: 'Bulk edit',
  bulkInput: `${table} as text`,
});
const QUERY = labels('Query params', 'Query param');
const HEADERS = labels('Headers', 'Header');
const emptyRow = () => ({ id: newKey('try'), enabled: true, key: '', value: '', description: '' });

type ViewProps = Readonly<{
  endpoint: EndpointDef;
  call: RouteCall;
  /** Opens the call in Requests, where it can be saved. */
  onOpenRequests?: (() => void) | undefined;
}>;

/** Says what these views are: the call, and not the route. */
function OnlyThisCall({ call, onOpenRequests }: Omit<ViewProps, 'endpoint'>) {
  return (
    <p className="mocks-only">
      Only for this call. Nothing here is saved in the route: its description is in Rules.
      {onOpenRequests === undefined ? null : <button type="button" className="mocks-link" title="Save the call there, or send it with every header" onClick={onOpenRequests}>Open in Requests</button>}
      {call.changed ? <button type="button" className="mocks-link" onClick={(event) => {
        // The button goes away with the edits, so the view gets the focus.
        focusView(event.currentTarget);
        call.reset();
      }}>Start again from the route</button> : null}
    </p>
  );
}

export function CallParams({ endpoint, call, onOpenRequests }: ViewProps) {
  const names = paramNames(call.call);
  const known = paramRows(endpoint);
  const [writing, setWriting] = useState(false);
  return (
    <div className="mocks-call">
      <OnlyThisCall call={call} onOpenRequests={onOpenRequests} />
      {names.length === 0 ? null : (
        <>
          <h3 className="mocks-label">In the path</h3>
          <NamedValues
            label="Path params"
            missing="No value yet"
            rows={names.map((name) => ({ name, value: call.call.params[name] ?? '', note: known.find((row) => row.name === name)?.type ?? '' }))}
            onChange={(name, value) => { call.edit({ params: { ...call.call.params, [name]: value } }); }}
          />
        </>
      )}
      <h3 className="mocks-label">Query</h3>
      <KeyValueTable rows={call.call.query} onChange={(query) => { call.edit({ query }); }} createRow={emptyRow} labels={QUERY} empty="This call has no query params." />
      {writing ? (
        <label className="mocks-field">
          <span className="mocks-muted">Path of this call. A part such as :id takes its value from In the path.</span>
          <input aria-label="Path" className="mocks-mono" spellCheck={false} autoComplete="off" autoFocus value={call.call.path} onChange={(event) => { call.edit({ path: event.target.value }); }} />
        </label>
      ) : (
        <button type="button" className="mocks-link" onClick={() => { setWriting(true); }}>Change the path of this call</button>
      )}
    </div>
  );
}

/** Signs the call in as an app user, with a token that the engine makes. */
function ActAsField({ backend, endpoint, call, canWrite }: ViewProps & Readonly<{ backend: string; canWrite: boolean }>) {
  const id = useId();
  const users = useAdminQuery<UsersPage>(backend, '/users?limit=100');
  const list = users.data?.users ?? [];
  const issue = useMutation({ mutationFn: call.issue, onSuccess: (actAs) => { call.edit({ actAs }); } });
  const { actAs } = call.call;
  const says = issue.isPending
    ? 'Making a token…'
    : actAs !== null
      ? `Signed in as ${actAs.username}`
      : !canWrite
        ? 'Making a token needs the editor role.'
        : endpoint.auth === 'bearer'
          ? 'This route needs sign-in: pick an app user.'
          : users.data !== undefined && list.length === 0
            ? 'No app users yet: add them in Data, Users and tokens.'
            : '';
  return (
    <>
      <div className="mocks-try-act">
        <label className="mocks-label" htmlFor={`${id}-as`}>Act as</label>
        <select
          id={`${id}-as`}
          value={actAs?.userId ?? ''}
          disabled={!canWrite || issue.isPending}
          onChange={(event) => {
            const chosen = list.find((user) => String(user.id) === event.target.value);
            issue.reset();
            if (chosen === undefined) call.edit({ actAs: null });
            else issue.mutate({ id: String(chosen.id), username: chosen.username });
          }}
        >
          <option value="">Nobody</option>
          {actAs !== null && !list.some((user) => String(user.id) === actAs.userId) ? <option value={actAs.userId}>{actAs.username}</option> : null}
          {list.map((user) => (
            <option key={user.id} value={String(user.id)} disabled={user.disabled}>{user.disabled ? `${user.username} (disabled)` : user.username}</option>
          ))}
        </select>
        <span className="mocks-muted" role="status">{says}</span>
      </div>
      {issue.error === null ? null : <p className="mocks-error" role="alert">No token was issued: {errorMessage(issue.error)}</p>}
    </>
  );
}

export function CallHeaders({ backend, endpoint, call, canWrite, onOpenRequests }: ViewProps & Readonly<{ backend: string; canWrite: boolean }>) {
  const { actAs, headers } = call.call;
  const { leftOut, allHeaders } = call.built;
  /** A body brings its type, unless a row of the call has one. */
  const isType = (name: string) => name.trim().toLowerCase() === 'content-type';
  const brought = headers.some((row) => row.enabled && isType(row.key)) ? undefined : allHeaders.find(([name]) => isType(name));
  return (
    <div className="mocks-call">
      <OnlyThisCall call={call} onOpenRequests={onOpenRequests} />
      <ActAsField backend={backend} endpoint={endpoint} call={call} canWrite={canWrite} />
      {actAs === null ? null : (
        <table className="mocks-table" aria-label="Signed-in header">
          <tbody>
            <tr className="inherit">
              <td className="k">Authorization <span className="mocks-badge">Act as</span></td>
              <td className="v">Bearer {maskToken(actAs.token)}</td>
            </tr>
          </tbody>
        </table>
      )}
      <KeyValueTable rows={headers} onChange={(rows) => { call.edit({ headers: rows }); }} createRow={emptyRow} labels={HEADERS} empty={actAs === null && brought === undefined ? 'This call has no headers.' : 'This call has no other headers.'} />
      {brought === undefined ? null : <p className="mocks-muted">{brought.join(': ')} goes with it, because the call has a body.</p>}
      {leftOut.length === 0 ? null : (
        <p className="mocks-muted">
          Send can set only Accept, Authorization, Content-Type and X-Mockrain-Scenario, so {leftOut.join(', ')} {leftOut.length === 1 ? 'is' : 'are'} left out. Copy as cURL keeps every header.
        </p>
      )}
    </div>
  );
}

export function CallBody({ endpoint, call, onOpenRequests }: ViewProps) {
  const { method, body } = call.call;
  const [writing, setWriting] = useState(false);
  return (
    <div className="mocks-call">
      <OnlyThisCall call={call} onOpenRequests={onOpenRequests} />
      {method === 'GET' ? (
        <p className="mocks-muted">A GET request has no body.</p>
      ) : endpoint.type === 'upload' ? (
        <label className="mocks-call-file">
          Text of the file
          <textarea rows={6} spellCheck={false} value={body} onChange={(event) => { call.edit({ body: event.target.value }); }} />
          <span className="mocks-muted">Send uploads this text as one file. Its name is in Params, and its type in Headers. To upload a picture or several files, use Requests.</span>
        </label>
      ) : body === '' && !writing ? (
        <p className="mocks-one-line">This call has no body. <button type="button" onClick={() => { setWriting(true); call.edit({ body: '{\n  \n}' }); }}><Glyph name="plus" /> Add a body</button></p>
      ) : (
        <div className="mocks-editor">
          <JsonEditor label="Request body" value={body} onChange={(next) => { call.edit({ body: next }); }} schema={call.schema} height={220} takesFocus={writing} />
        </div>
      )}
    </div>
  );
}
