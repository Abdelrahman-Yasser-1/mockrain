import { useId, useMemo, useState, type ReactNode } from 'react';

import type { DataPage, Definition, EndpointDef, RequestEntry, Scenario } from '../api/types';
import { HelpIcon } from '../guide/HelpIcon';
import { useAdminQuery } from '../hooks/lb';
import { faultsSummary } from '../lib/endpointFaults';
import { errorMessage } from '../lib/errors';
import { jsonProblem } from '../lib/jsonProblem';
import { MenuButton } from '../ui/controls';
import { DynamicValuesHelp } from '../ui/DynamicValuesHelp';
import { ResponseEditor } from '../ui/ResponseEditor';
import { SchemaView } from '../ui/SchemaView';
import { labelOf, NORMAL, ROTATING } from './choices';
import { errorExample, normalExample, wrapped, wrapperOf } from './example';
import { captureReply } from './kinds';
import { afterText, AfterThis, ConditionsTable, HeadersTable } from './ResponseParts';
import { BUILTIN_SCENARIOS, delayText, fixedProblem, itemProblem, newKey, normalStatus, scenarioOf, type BodyKind, type FixedResponse, type ScenarioItem } from './responses';
import type { Now } from './useNow';
import { useResponseActions } from './useResponseActions';
import type { Responses } from './useResponses';

const pretty = (value: unknown): string => (value === undefined ? '' : JSON.stringify(value, null, 2));
const sentence = (problem: string): string => `${problem.charAt(0).toUpperCase()}${problem.slice(1)}.`;
/** How many rows an example is made from. */
const ROWS = 50;

type Place = 'table' | 'users' | 'settings';
/** Where Normal comes from when it is not written here, and the place that changes it. */
function sourceOf(endpoint: EndpointDef): { text: string; to?: Place; link?: string } | null {
  switch (endpoint.type) {
    case 'static':
    case 'inbox':
      return null;
    case 'crud':
      return { text: `This comes from the table ${endpoint.collection}, so it changes with the data.`, to: 'table', link: `Open the table ${endpoint.collection}` };
    case 'handler':
      return { text: `This comes from the code in ${endpoint.file}. Open that file in your editor to change it.` };
    case 'auth':
      return { text: 'This comes from the sign-in of the backend and its app users.', to: 'users', link: 'Open the app users' };
    case 'users':
      return { text: 'This comes from the app users of the backend.', to: 'users', link: 'Open the app users' };
    case 'upload':
      return { text: 'This says where the uploaded file is.' };
    case 'download':
      return { text: 'This is the stored file with the id from the path, so it has no text to show.' };
    case 'graphql':
      return { text: 'This is what the query asks for. The schema is in Settings.', to: 'settings', link: 'Open Settings' };
    default:
      return { text: 'This is a stream that stays open. Its messages are in Settings.', to: 'settings', link: 'Open Settings' };
  }
}

/** The schema an imported file documents for the response with this status, when there is one. */
const documentedSchema = (endpoint: EndpointDef, status: string) => Object.values(endpoint.scenarios ?? {}).find((scenario) => (scenario.status ?? 200) === Number(status) && scenario.schema !== undefined)?.schema;

export interface MockResponseProps {
  backend: string;
  endpoint: EndpointDef;
  definition: Definition;
  responses: Responses;
  active: Now;
  /** The requests to this route, for an example of what code sends. */
  entries: readonly RequestEntry[];
  canWrite: boolean;
  onSaved: () => Promise<void>;
  /** Sends the call of the route and asks for this response, saved or not (T17.S3b). Its result shows as the last response. */
  onTest: (name: string, scenario: Scenario) => void;
  /** Opens where Normal comes from. */
  onOpen: (place: Place) => void;
}

type Part = 'name' | 'headers' | 'when' | 'then';

/** An example of Normal, as the app gets it. `undefined` when nothing is known yet. */
function useNormalExample(backend: string, endpoint: EndpointDef, definition: Definition, entries: readonly RequestEntry[]) {
  const table = endpoint.type === 'crud' && (definition.collections ?? []).some((item) => item.name === endpoint.collection) ? endpoint.collection : null;
  const page = useAdminQuery<DataPage>(backend, `/data/${encodeURIComponent(table ?? '')}?limit=${String(ROWS)}`, { enabled: table !== null });
  const body = entries.findLast((entry) => entry.matchedBy === 'normal' && entry.res.truncated !== true && entry.res.body !== undefined)?.res.body;
  const made = normalExample(endpoint, { ...(page.data === undefined ? {} : { rows: page.data.rows, total: page.data.total }), last: body });
  // What was sent has the wrapper of the backend already.
  return { example: made === undefined || made === body ? made : wrapped(definition, endpoint, made), error: page.error };
}

/** The editor of one response of a route (T17.W3c): its status, delay, headers, conditions and what follows in a line, then its body. */
export function MockResponse({ backend, endpoint, definition, responses, active, entries, canWrite, onSaved, onTest, onOpen }: MockResponseProps) {
  const ids = useId();
  const [part, setPart] = useState<Part | null>(null);
  const actions = useResponseActions(backend, endpoint, responses, onSaved);
  const normal = useNormalExample(backend, endpoint, definition, entries);
  const { draft } = responses;

  const which = responses.shown ?? active.now.key;
  // A route that goes through its responses never sends Normal, so the first of them shows.
  const item = which === NORMAL ? null : responses.find(which === ROTATING ? (draft.items[0]?.key ?? NORMAL) : which);
  const key = item?.key ?? NORMAL;
  const saved = item === null ? undefined : responses.savedItem(key);
  const built = key.startsWith('built:');
  const own = Object.keys(endpoint.scenarios ?? {});
  const names = item === null ? own : [...own.filter((name) => saved?.name !== name), item.name];
  const fixed = item === null ? draft.fixed : null;
  const label = item === null ? 'Normal' : item.name.trim() === '' ? 'Unnamed' : labelOf(item.name.trim());
  const dirty = responses.changed(key);
  const set = (patch: Partial<ScenarioItem>) => {
    if (item === null) return;
    responses.edit({ ...item, ...patch });
    // The editor stays on this response, also when another window chooses another one.
    responses.show(key);
  };
  const setFixed = (patch: Partial<FixedResponse>) => {
    if (fixed === null) return;
    responses.editNormal({ ...fixed, ...patch });
    responses.show(NORMAL);
  };

  const errorBody = item?.body === 'none' && Number(item.status) >= 400;
  const text = item === null ? (fixed?.bodyText ?? pretty(normal.example)) : item.body === 'written' ? item.bodyText : item.body === 'normal' ? pretty(normal.example) : errorBody ? pretty(errorExample(definition, Number(item.status))) : '';
  const written = item === null ? fixed !== null && text.trim() !== '' : item.body === 'written';
  const broken = useMemo(() => (written ? jsonProblem(text) : null), [written, text]);
  const problem = item === null ? (fixed === null ? null : fixedProblem(fixed)) : itemProblem(item, names);
  const source = item === null ? sourceOf(endpoint) : null;
  const readOnly = !canWrite || source !== null || item?.body === 'normal';
  const state =
    broken !== null
      ? text.trim() === ''
        ? 'The text is empty. To send no body, choose it above.'
        : `Invalid JSON: line ${String(broken.line)}, column ${String(broken.column)}. ${broken.message}`
      : dirty
        ? 'Unsaved draft'
        : built
          ? "Built in. The first save makes it this route's own."
          : 'Saved';
  const joins = item !== null && saved === undefined && dirty && (endpoint.rotation ?? 'matching') !== 'matching';
  const isActive = active.now.key === key || (item !== null && active.now.key === (saved?.name ?? item.name));
  const schema = item === null ? (fixed === null ? undefined : documentedSchema(endpoint, fixed.status)) : item.extra.schema;
  const status = item === null ? (fixed?.status ?? String(normalStatus(endpoint) ?? '')) : item.body === 'normal' ? String(normalStatus(endpoint) ?? '') : item.status;
  const headers = item === null ? fixed?.headers : item.headers;
  const count = (rows: number) => (rows === 0 ? 'none' : String(rows));

  const editText = (value: string) => {
    if (item === null) setFixed({ bodyText: value });
    // Writing over an example, or into an empty body, makes a body of its own.
    else set({ body: 'written', bodyText: value });
  };
  const kinds: Record<BodyKind, string> = { written: 'The JSON below', normal: 'The body of Normal', none: Number(item?.status) >= 400 ? 'The error text of the backend' : 'No body' };
  const toggle = (id: Part, title: string, value: string): ReactNode => (
    <button type="button" className="mocks-part" aria-expanded={part === id} aria-controls={`${ids}-part`} aria-label={`${title}: ${value}`} onClick={() => { setPart(part === id ? null : id); }}>
      {title} <span className="mocks-part-value">{value}</span>
    </button>
  );
  const test = () => {
    if (item !== null) onTest(item.name.trim(), scenarioOf(item));
    else if (fixed !== null) onTest('Normal', { status: Number(fixed.status), ...(text.trim() === '' ? {} : { body: JSON.parse(text) as unknown }), ...(fixed.headers.length === 0 ? {} : { headers: Object.fromEntries(fixed.headers.filter((row) => row.key.trim() !== '').map((row) => [row.key.trim(), row.value])) }) });
  };
  const place = own.indexOf(saved?.name ?? '');
  const menu = [
    { id: 'name', label: 'Rename' },
    ...(saved === undefined
      ? []
      : [
          { id: 'earlier', label: 'Move earlier', ...(place > 0 ? {} : { disabledReason: 'It is the first one' }) },
          { id: 'later', label: 'Move later', ...(place < own.length - 1 ? {} : { disabledReason: 'It is the last one' }) },
          { id: 'delete', label: 'Delete', danger: true },
        ]),
  ];
  const onMenu = (id: string) => {
    if (item === null) return;
    if (id === 'name') setPart('name');
    else if (id === 'delete') actions.remove.mutate(item);
    else actions.move.mutate({ item, by: id === 'earlier' ? -1 : 1 });
  };
  const faults = faultsSummary(endpoint.faults);
  const templates = Object.keys(definition.responseTemplates ?? {});
  const builtIns = Object.keys(BUILTIN_SCENARIOS).filter((name) => !draft.items.some((entry) => entry.name === name || entry.key === `built:${name}`));
  const option = (value: string, name: string) => (
    <option key={value} value={value}>{name}{responses.changed(value) && !(value.startsWith('built:') && !draft.items.some((entry) => entry.key === value)) ? ', not saved' : ''}</option>
  );

  return (
    <div className="mocks-mock" role="group" aria-label="Mock response">
      <div className="mocks-mock-line">
        <label className="mocks-mock-field">
          Response
          <select aria-label="Response to edit" value={key} onChange={(event) => { responses.show(event.target.value); }}>
            {option(NORMAL, 'Normal')}
            {draft.items.map((entry) => option(entry.key, entry.name.trim() === '' ? 'Unnamed' : labelOf(entry.name.trim())))}
            {builtIns.map((name) => option(`built:${name}`, labelOf(name)))}
          </select>
        </label>
        <label className="mocks-mock-field">
          Status
          <input className="mocks-number" aria-label="Status" inputMode="numeric" value={status} placeholder={written ? '200' : ''} readOnly={!canWrite || source !== null || item?.body === 'normal'} aria-invalid={problem !== null && problem.includes('status')} onChange={(event) => { if (item === null) setFixed({ status: event.target.value }); else set({ status: event.target.value }); }} />
        </label>
        {item === null ? (
          <button type="button" className="mocks-part" title="The delay of Normal is a setting of the route." onClick={() => { onOpen('settings'); }}>
            Delay <span className="mocks-part-value">{delayText(endpoint.latency) ?? 'as the backend'}</span>
          </button>
        ) : (
          <label className="mocks-mock-field">
            Delay
            <input className="mocks-number" aria-label="Delay in ms" inputMode="numeric" value={item.delay} placeholder={delayText(endpoint.latency) ?? 'none'} readOnly={!canWrite} onChange={(event) => { set({ delay: event.target.value }); }} />
            ms
          </label>
        )}
        {headers === undefined || item?.body === 'normal' ? null : toggle('headers', 'Headers', count(headers.filter((row) => row.key.trim() !== '').length))}
        {item === null ? null : toggle('when', 'Conditions', count(item.when.length))}
        {item === null ? null : toggle('then', 'After this', afterText(item.then))}
        {item !== null && canWrite && !built ? <MenuButton label={`More for ${label}`} className="ghost" items={menu} disabled={actions.busy} onSelect={onMenu}>More</MenuButton> : null}
      </div>
      {part === null || (item === null && part !== 'headers') ? null : (
        <div className="mocks-mock-part" id={`${ids}-part`}>
          {part === 'name' && item !== null ? (
            <label className="mocks-mock-field">
              Name
              <input autoFocus aria-label="Name of this response" value={item.name} readOnly={!canWrite} onChange={(event) => { set({ name: event.target.value }); }} />
            </label>
          ) : null}
          {part === 'headers' && headers !== undefined ? <HeadersTable rows={headers} label="Response headers" editable={canWrite} onChange={(next) => { if (item === null) setFixed({ headers: next }); else set({ headers: next }); }} /> : null}
          {part === 'when' && item !== null ? (
            <>
              <p className="mocks-muted">
                {item.when.length === 0 ? 'Without conditions, your app gets this response only when it is chosen in Active response.' : 'While Normal is active, a request that meets every condition gets this response.'}{' '}
                <HelpIcon text="The responses are looked at in their order, and the first one whose conditions fit is sent. More has Move earlier and Move later. A request can also ask for a response by its name, with the header x-mockrain-scenario." />
              </p>
              {item.when.length === 0 && !canWrite ? null : <ConditionsTable rows={item.when} label="Condition" editable={canWrite} onChange={(when) => { set({ when }); }} />}
            </>
          ) : null}
          {part === 'then' && item !== null ? <AfterThis then={item.then} targets={[...new Set([...own.filter((name) => name !== saved?.name), ...Object.keys(BUILTIN_SCENARIOS)])]} editable={canWrite} onChange={(then) => { set({ then }); }} /> : null}
        </div>
      )}
      {item?.extra.description === undefined ? null : <p className="mocks-muted">{item.extra.description}</p>}
      {faults === null ? null : <p className="mocks-muted" aria-label="Endpoint faults">{faults}</p>}
      {source === null ? null : (
        <div className="mocks-mock-source">
          <p>{source.text}{text === '' ? (endpoint.type === 'handler' ? ' Send the route once to see an example.' : '') : ' Below is an example of what your app gets.'}</p>
          {source.to === undefined || source.link === undefined ? null : <button type="button" className="mocks-link" onClick={() => { if (source.to !== undefined) onOpen(source.to); }}>{source.link}</button>}
          {canWrite && text !== '' ? (
            <button type="button" className="mocks-link" onClick={() => {
              const taken = new Set(draft.items.map((entry) => entry.name));
              let name = 'response';
              for (let index = 2; taken.has(name); index += 1) name = `response${String(index)}`;
              responses.add({ key: newKey('new'), name, status: status === '' ? '200' : status, delay: '', body: 'written', bodyText: text, headers: [], when: [], then: null, extra: {} });
            }}>Use as a new response</button>
          ) : null}
        </div>
      )}
      {normal.error === null ? null : <p className="mocks-error" role="alert">{errorMessage(normal.error)}</p>}
      {endpoint.type === 'inbox' && item === null && text.trim() === '' ? <p className="mocks-muted">An empty body sends <span className="mocks-mono">{JSON.stringify(captureReply(endpoint).body)}</span>.</p> : null}
      {written && !broken && wrapperOf(definition, endpoint) !== undefined && (status === '' || /^2/.test(status)) ? <p className="mocks-muted">The backend puts this into its success wrapper before it is sent.</p> : null}

      {source !== null && text === '' ? null : (
        <div className="mocks-body">
          <ResponseEditor
            // The code editor takes "read only" when it opens.
            key={`${key}:${String(readOnly)}`}
            label="Response body"
            value={text}
            onChange={editText}
            schema={schema}
            saved={item === null ? responses.saved.fixed?.bodyText : saved?.body === 'written' ? saved.bodyText : undefined}
            height={200}
            invalid={broken !== null}
            readOnly={readOnly}
            title={`${label} · ${source !== null || item?.body === 'normal' ? 'example' : errorBody ? 'error text' : 'JSON'}`}
            actions={
              <>
                {item === null ? null : (
                  <select aria-label="What it sends" value={item.body} disabled={!canWrite} onChange={(event) => {
                    const body = event.target.value as BodyKind;
                    set({ body, ...(body === 'written' && item.bodyText.trim() === '' ? { bodyText: text === '' ? '{}' : text } : {}), ...(body === 'none' && item.status.trim() === '' ? { status: '200' } : {}) });
                  }}>
                    {(['written', 'normal', 'none'] as const).map((kind) => <option key={kind} value={kind}>{kinds[kind]}</option>)}
                  </select>
                )}
                {readOnly || templates.length === 0 ? null : (
                  <MenuButton label="Use template" className="ghost" items={templates.map((name) => ({ id: name, label: name }))} onSelect={(name) => { editText(pretty({ template: name, with: {} })); }}>Use template</MenuButton>
                )}
                {readOnly ? null : <DynamicValuesHelp />}
                {canWrite && source === null ? <button type="button" className="ghost" disabled={!dirty || actions.busy} onClick={() => { actions.reset(item); }}>Reset</button> : null}
              </>
            }
          />
          {source !== null || !canWrite ? null : (
            <div className="mocks-body-foot">
              <p role="status" aria-label="State of this response" className={broken === null ? 'mocks-body-state' : 'mocks-body-state bad'}>{state}</p>
              <button type="button" disabled={problem !== null} onClick={test}>Test draft</button>
              {dirty && item !== null && !isActive ? <button type="button" disabled={problem !== null || actions.busy} onClick={() => { actions.save.mutate({ item, use: true }); }}>Save and use</button> : null}
              <button type="button" className="primary" disabled={!dirty || problem !== null || actions.busy} onClick={() => { actions.save.mutate({ item, use: false }); }}>{actions.save.isPending ? 'Saving…' : 'Save'}</button>
            </div>
          )}
        </div>
      )}
      {problem === null || broken !== null ? null : <p className="mocks-error" role="alert">{sentence(problem)}</p>}
      {actions.save.error === null ? null : <p className="mocks-error" role="alert">{errorMessage(actions.save.error)}</p>}
      {joins ? <p className="mocks-muted">This route sends its own responses {endpoint.rotation === 'random' ? 'at random' : 'in turn'}. After the save, this one is one of them.</p> : null}
      {item?.extra.schema === undefined ? null : (
        <details className="mocks-schema">
          <summary>Schema from the imported file</summary>
          <SchemaView schema={item.extra.schema} label={`Schema of ${label}`} />
        </details>
      )}
    </div>
  );
}
