import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { useApi } from '../api/context';
import type { EndpointDef, ResponseTemplateDef } from '../api/types';
import { AUTH_ACTIONS, METHODS, problemsOf, USER_ACTIONS } from '../lib/endpointForm';
import { errorMessage } from '../lib/errors';
import { ErrorNote } from '../ui/bits';
import { DynamicValuesHelp } from '../ui/DynamicValuesHelp';
import { FaultsFields } from '../ui/FaultsFields';
import { HeadersEditor } from '../ui/HeadersEditor';
import { LatencyFields, NetworkFields } from '../ui/NetworkFields';
import { ResponseEditor } from '../ui/ResponseEditor';
import { CheckField, Check, LimitFields, SelectField, TextField, type FormPart } from './FormFields';
import { EventsFields, GraphqlFields, SocketFields } from './LiveFields';
import { TableFields } from './TableFields';

export interface RouteFieldsProps extends FormPart {
  backend: string;
  /** The backend's response templates, to wrap with or use as a body. */
  templates: Readonly<Record<string, ResponseTemplateDef>>;
  /** The folders that are there, for the list of the folder field. */
  folders: readonly string[];
  /** The route being edited. A new one and a copy have none. */
  editing?: EndpointDef;
  /** Opens Mock response, where the body of a saved route is. */
  onOpenResponse?: () => void;
  /** An example of the response, right below what the route does. */
  preview: ReactNode;
}

/** What a sign-in step needs or does that its name does not say. */
const STEPS: Readonly<Record<string, string>> = {
  updateMe: 'It also changes the password, with currentPassword and password.',
  logout: 'With a sign-in it ends the session of the person. Without a sign-in it takes a refresh token in the body, so an app whose access token is too old can also log out.',
  forgotPassword: 'It asks for a code. It never says whether the email is known.',
  resetPassword: 'It takes { email, code, password }, sets the password and ends every session. A wrong or used code gets { "success": false }.',
  deleteMe: 'It takes { password } and removes the account with its sessions, its photo and the rows it owns.',
  photo: 'It takes { "data": "..." } with the picture as base64, or null to remove it. It needs a Serve files route without a sign-in, so that the app can show the photo.',
};

function CodeFields({ backend, part }: { backend: string; part: FormPart }) {
  const api = useApi();
  const { form } = part;
  const [created, setCreated] = useState<{ for: string; file: string } | null>(null);
  const makeFile = useMutation({
    mutationFn: () => api.createHandler(backend, form.file.replace(/^handlers\//, '')),
    onSuccess: (file) => { setCreated({ for: form.file, file }); },
  });
  return (
    <>
      <div className="mocks-set-row">
        <TextField part={part} name="file" label="File name" />
        <TextField part={part} name="timeoutMs" label="Time limit (ms)" number />
      </div>
      <div className="mocks-set-row">
        <button type="button" disabled={problemsOf(form).some((item) => item.field === 'file') || makeFile.isPending} onClick={() => { makeFile.mutate(); }}>Create file from example</button>
        {created?.for === form.file ? <span className="ok" role="status">Created {created.file}. Open it in your editor to change what it does.</span> : null}
      </div>
      <ErrorNote error={makeFile.error === null ? null : errorMessage(makeFile.error)} />
      <p className="warning">This is code that runs on this computer with your permissions. It is not a sandbox: only use backends you trust.</p>
    </>
  );
}

/** The status and the body of a new route. A saved one has them in Mock response. */
function BodyFields({ part, templates }: { part: FormPart; templates: RouteFieldsProps['templates'] }) {
  const error = part.problem('body');
  const setBody = (body: string) => { part.setForm((form) => ({ ...form, body })); };
  return (
    <>
      <TextField part={part} name="status" label="Status" number />
      <div className="mocks-set">
        <div className="mocks-set-row">
          <span className="mocks-set-label">JSON body</span>
          {Object.keys(templates).length === 0 ? null : (
            <select aria-label="Use a template" value="" onChange={(event) => { if (event.target.value !== '') setBody(JSON.stringify({ template: event.target.value, with: {} }, null, 2)); }}>
              <option value="">Use a template…</option>
              {Object.keys(templates).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          )}
          <DynamicValuesHelp />
        </div>
        <ResponseEditor label="JSON body" value={part.form.body} onChange={setBody} invalid={error !== undefined} />
        {error === undefined ? null : <span className="error">{error}</span>}
      </div>
    </>
  );
}

function KindFields({ backend, part, templates, editing, onOpenResponse }: { backend: string; part: FormPart } & Pick<RouteFieldsProps, 'templates' | 'editing' | 'onOpenResponse'>) {
  const { form } = part;
  switch (form.type) {
    case 'crud':
      return <TableFields part={part} />;
    case 'static':
    case 'inbox':
      return (
        <>
          {editing?.type === form.type ? (
            <p className="mocks-muted">
              The status, headers and body are in Mock response.{' '}
              {onOpenResponse === undefined ? null : <button type="button" className="mocks-link" onClick={onOpenResponse}>Open Mock response</button>}
            </p>
          ) : (
            <BodyFields part={part} templates={templates} />
          )}
          {form.type === 'inbox' ? <LimitFields part={part} /> : null}
        </>
      );
    case 'auth':
    case 'users':
      return (
        <>
          <SelectField part={part} name="action" label="What it does" follows hint="It works on the built-in app users. They are in Data, Users." options={(form.type === 'auth' ? AUTH_ACTIONS : USER_ACTIONS).map((action) => [action.value, action.label] as const)} />
          {form.type === 'auth' && STEPS[form.action] !== undefined ? <p className="mocks-muted">{STEPS[form.action]}</p> : null}
        </>
      );
    case 'upload':
      return (
        <div className="mocks-set-row">
          <TextField part={part} name="maxMb" label="Largest file (MB)" number placeholder="As the backend" />
          <CheckField part={part} name="multiple" label="Accept several files at once" />
        </div>
      );
    case 'download':
      return <p className="mocks-muted">The path needs an :id part, such as /media/:id. It sends the stored file with that id.</p>;
    case 'handler':
      return <CodeFields backend={backend} part={part} />;
    case 'graphql':
      return <GraphqlFields backend={backend} part={part} />;
    case 'websocket':
      return <SocketFields part={part} />;
    case 'sse':
      return <EventsFields part={part} />;
  }
}

/** Everything about a route but its kind and its responses (T17.W3c). Used for a new route, a copy and a saved one. */
export function RouteFields({ backend, templates, folders, editing, onOpenResponse, preview, ...part }: RouteFieldsProps) {
  const { form, setForm, problem } = part;
  const methods = form.type === 'inbox' ? (['ANY', ...METHODS] as const) : METHODS;
  const missing = form.wrap !== 'inherit' && form.wrap !== 'none' && templates[form.wrap] === undefined;
  /** Mock response holds the headers of a saved route whose response is written. */
  const headersElsewhere = editing?.type === form.type && (form.type === 'static' || form.type === 'inbox');
  return (
    <>
      <fieldset className="mocks-set-group">
        <legend>Address</legend>
        <div className="mocks-set-row">
          <div className="mocks-set-method"><SelectField part={part} name="method" label="Method" options={methods.map((method) => [method, method === 'ANY' ? 'Any method' : method] as const)} /></div>
          <div className="grow"><TextField part={part} name="path" label="Path" placeholder="/products/:id" hint="The part after the server name. A part like :id stands for any value." /></div>
        </div>
        <Check
          label="Needs sign-in"
          hint="Without a valid access token the app gets 401."
          on={form.auth === 'bearer'}
          onChange={(on) => { setForm((now) => ({ ...now, auth: on ? 'bearer' : 'none' })); }}
        />
        {problem('auth') === undefined ? null : <span className="error">{problem('auth')}</span>}
      </fieldset>
      <fieldset className="mocks-set-group">
        <legend>How it works</legend>
        <KindFields backend={backend} part={part} templates={templates} {...(editing === undefined ? {} : { editing })} {...(onOpenResponse === undefined ? {} : { onOpenResponse })} />
        {preview}
      </fieldset>
      <fieldset className="mocks-set-group">
        <legend>Folder and note</legend>
        <div className="mocks-set-row">
          <TextField part={part} name="folder" label="Folder" list={folders} placeholder="From the path" hint="Where the route is in the list on the left. Without one, it is the first part of the path." />
          <TextField part={part} name="tags" label="Other tags" placeholder="beta, admin" hint="Separated by commas." />
        </div>
        <TextField part={part} name="summary" label="Note" />
        <TextField part={part} name="aliases" label="More paths" lines={2} hint="Other paths that do the same, one on each line." />
      </fieldset>
      <fieldset className="mocks-set-group">
        <legend>Around the response</legend>
        <SelectField
          part={part}
          name="wrap"
          label="Success wrapper"
          hint="The wrapper of the backend puts the response inside something like { success, data, message }. It is in Settings."
          options={[['inherit', 'Same as the backend'], ['none', 'No wrapper'], ...Object.keys(templates).map((name) => [name, `Template: ${name}`] as const), ...(missing ? [[form.wrap, `${form.wrap} (missing)`] as const] : [])]}
        />
        {headersElsewhere ? null : <HeadersEditor label="Headers" rows={form.headers} onChange={(headers) => { setForm((now) => ({ ...now, headers })); }} />}
      </fieldset>
      <fieldset className="mocks-set-group">
        <legend>Speed</legend>
        <LatencyFields form={form.latency} onChange={(latency) => { setForm((now) => ({ ...now, latency })); }} inheritLabel="Same as the backend" />
        {problem('latency') === undefined ? null : <span className="error">{problem('latency')}</span>}
        <NetworkFields form={form.network} onChange={(network) => { setForm((now) => ({ ...now, network })); }} inheritLabel="Same as the backend" />
        {problem('network') === undefined ? null : <span className="error">{problem('network')}</span>}
        <span className="mocks-muted">The delay of a response wins over these.</span>
      </fieldset>
      <fieldset className="mocks-set-group">
        <legend>Faults</legend>
        <span className="mocks-muted">Trouble on purpose, for this route only. In test mode they are off, unless a request sends x-mockrain-test-faults: 1.</span>
        <FaultsFields form={form.faults} onChange={(faults) => { setForm((now) => ({ ...now, faults })); }} />
        {problem('faults') === undefined ? null : <span className="error">{problem('faults')}</span>}
      </fieldset>
    </>
  );
}
