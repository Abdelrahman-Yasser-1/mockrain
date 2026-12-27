import { useState, type ReactNode } from 'react';

import type {
  RunnerExample,
  RunnerExampleSaved,
  RunnerResponse,
  RunnerSavedScenario,
} from '../api/admin-api.gen';

import { ResponsePanel } from '../components/ResponsePanel';

import { describeCheck, type TestsOutcome } from './checks';
import { HeaderTable } from './HeaderTable';
import { formatSize, panelTone } from './model';
import { ResponseBody } from './ResponseBody';
import { ResponseCookies, setCookiesOf, type CookieJarAccess } from './ResponseCookies';
import { ExamplePicker, ExampleView, SaveExampleDialog } from './ResponseExamples';
import { SaveMockDialog } from './SaveMockDialog';

const VIEWS = ['body', 'headers', 'cookies', 'timeline', 'tests'] as const;
type View = (typeof VIEWS)[number];
const VIEW_NAMES: Record<View, string> = {
  body: 'Body',
  headers: 'Headers',
  cookies: 'Cookies',
  timeline: 'Timeline',
  tests: 'Tests',
};

export type ResponsePaneProps = Readonly<{
  /** The Response below switch, shown in the head (UX-15). */
  layoutToggle?: ReactNode;
  response: RunnerResponse | undefined;
  error: string | null;
  /** What went wrong, in a few words, above the error. */
  errorTitle?: string;
  sending: boolean;
  /** The method sent, for saving the response on its route. */
  method?: string;
  /** Saves the response as one of the responses of its route; left out when the user can't edit. */
  saveMock?: (name: string, replace: boolean) => Promise<RunnerSavedScenario>;
  /** The checks run on this response, when the request has any. */
  tests?: TestsOutcome | undefined;
  checking?: boolean;
  /** Whether the request has checks or variables, so the Tests view is offered. */
  hasChecks?: boolean;
  /** Where the copied variables can be kept; left out when the user can't edit. */
  copyTo?: CopyTarget | undefined;
  /** The backend's cookie jar, shown under Cookies. */
  jar?: CookieJarAccess | undefined;
  /** The saved request's name and examples, when the tab is a saved request. */
  requestName?: string | undefined;
  examples?: readonly RunnerExample[] | undefined;
  /** Keeps the response as a named example in the request's file; left out when the user can't edit. */
  saveExample?: ((name: string) => Promise<RunnerExampleSaved>) | undefined;
  deleteExample?: ((name: string) => Promise<void>) | undefined;
}>;

/**
 * The active environment the copied variables can be put into. `save` answers what it did, in words; it is left out for
 * a built-in environment, which can't be changed.
 */
export type CopyTarget = Readonly<{
  environment: string;
  save?: (values: Record<string, string>) => Promise<string>;
}>;

/** Puts the variables a request's checks copied into the active environment, so the next request can use them. */
function CopyToEnvironment({
  target,
  values,
}: {
  target: CopyTarget;
  values: Record<string, string>;
}) {
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'saving' }
    | { kind: 'done'; text: string }
    | { kind: 'failed'; text: string }
  >({ kind: 'idle' });
  const { save } = target;
  if (save === undefined)
    return (
      <p className="runner-muted">
        {target.environment} can’t be changed. Pick another environment to keep these values.
      </p>
    );
  return (
    <div className="runner-copy-env">
      <button
        type="button"
        disabled={state.kind === 'saving'}
        onClick={() => {
          setState({ kind: 'saving' });
          save(values).then(
            (text) => {
              setState({ kind: 'done', text });
            },
            (reason: unknown) => {
              setState({
                kind: 'failed',
                text: reason instanceof Error ? reason.message : String(reason),
              });
            },
          );
        }}
      >
        {state.kind === 'saving' ? 'Saving…' : `Put in ${target.environment}`}
      </button>
      {state.kind === 'done' && (
        <span role="status" className="runner-copy-done">
          {state.text}
        </span>
      )}
      {state.kind === 'failed' && (
        <span role="alert" className="runner-error">
          The values were not saved: {state.text}
        </span>
      )}
    </div>
  );
}

/** The checks' results (T17.E5): pass or fail for each, then the variables copied from the response. */
function TestsView({
  tests,
  checking,
  copyTo,
}: {
  tests: TestsOutcome | undefined;
  checking: boolean;
  copyTo: CopyTarget | undefined;
}) {
  if (checking) return <p className="runner-muted">Running checks…</p>;
  if (tests?.error !== undefined)
    return (
      <p role="alert" className="runner-error">
        The checks could not run: {tests.error}
      </p>
    );
  const outcome = tests?.outcome;
  if (outcome === undefined)
    return <p className="runner-muted">Send the request again to run its checks.</p>;
  const failed = outcome.results.filter((result) => !result.passed).length;
  const total = outcome.results.length;
  const variables = Object.entries(outcome.variables);
  return (
    <div className="runner-test-results">
      {total > 0 && (
        <p className={`runner-test-summary ${failed === 0 ? 'ok' : 'bad'}`} role="status">
          {failed === 0
            ? `All ${String(total)} ${total === 1 ? 'check' : 'checks'} passed.`
            : `${String(failed)} of ${String(total)} ${total === 1 ? 'check' : 'checks'} failed.`}
        </p>
      )}
      {total > 0 && (
        <ul className="runner-test-list" aria-label="Check results">
          {outcome.results.map((result, index) => (
            <li key={index} className={result.passed ? 'ok' : 'bad'}>
              <strong>{result.passed ? 'Passed' : 'Failed'}</strong>{' '}
              <span className="runner-code">{describeCheck(result.check)}</span>
              {!result.passed && (
                <span className="runner-test-detail">
                  {result.message ?? ''}
                  {result.actual !== undefined && ` Got ${result.actual}.`}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {(variables.length > 0 || outcome.missing.length > 0) && (
        <>
          <h3 className="runner-section">Variables</h3>
          {variables.length > 0 && (
            <table className="runner-headers" aria-label="Variables copied">
              <thead>
                <tr>
                  <th scope="col">Variable</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {variables.map(([name, value]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {variables.length > 0 && copyTo !== undefined && (
            <CopyToEnvironment
              key={`${copyTo.environment} ${JSON.stringify(outcome.variables)}`}
              target={copyTo}
              values={outcome.variables}
            />
          )}
          {outcome.missing.length > 0 && (
            <p className="runner-problem">Found nothing for {outcome.missing.join(', ')}.</p>
          )}
        </>
      )}
    </div>
  );
}

/** A name for the response, from the path the response came from and its status (`checkout-200`). */
export function suggestedScenario(url: string, status: number): string {
  let last: string;
  try {
    last =
      new URL(url).pathname
        .split('/')
        .filter((part) => part !== '')
        .pop() ?? '';
  } catch {
    last = '';
  }
  const slug = last.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${slug === '' || /^\d+$/.test(slug) ? 'saved' : slug}-${String(status)}`;
}

/** The phases of the timing breakdown, in the order they happen. A phase the exchange skipped is left out. */
const PHASES = [
  ['dnsMs', 'DNS lookup'],
  ['connectMs', 'Connect'],
  ['tlsMs', 'TLS handshake'],
  ['firstByteMs', 'Waiting for the first byte'],
  ['downloadMs', 'Download'],
] as const;

function Timeline({ response }: { response: RunnerResponse }) {
  const total = Math.max(response.timing.totalMs, 1);
  return (
    <div className="runner-timeline">
      <dl>
        {PHASES.map(([key, label]) => {
          const value = response.timing[key];
          if (value === undefined) return null;
          return (
            <div key={key}>
              <dt>{label}</dt>
              <dd>
                <span
                  className="runner-bar"
                  style={{ width: `${String(Math.max(2, (value / total) * 100))}%` }}
                  aria-hidden="true"
                />
                {value} ms
              </dd>
            </div>
          );
        })}
        <div className="runner-total">
          <dt>Total</dt>
          <dd>{response.timing.totalMs} ms</dd>
        </div>
      </dl>
      {response.redirects.length > 0 && (
        <>
          <h3 className="runner-section">Redirects followed</h3>
          <ol className="runner-redirects">
            {response.redirects.map((redirect, index) => (
              <li key={index}>
                <span className="runner-code">{redirect.status}</span> {redirect.url}
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="runner-muted">
        {response.via === 'in-process'
          ? 'Answered by this backend directly, with no network call.'
          : `Answered by ${response.url}.`}
      </p>
    </div>
  );
}

/** What a send to this backend's own login, refresh or logout did to the Local environment's token. */
const LOCAL_TOKEN_NOTES: Record<NonNullable<RunnerResponse['localToken']>, string> = {
  saved: 'Signed in: the token is kept as {{token}} in Local, for the requests you send next.',
  cleared: 'Signed out: {{token}} is no longer kept in Local.',
  failed: 'Signed in, but the token could not be kept in Local: the keychain refused.',
};

const WORDS = { title: 'Response', empty: 'Send the request to see its response here.', busy: 'Sending…', cancel: 'Cancel' };

/**
 * The response (R1, R8) in the panel of Routes (T17.W6): status, time and size, then the body, the headers or the
 * timing breakdown.
 */
export function ResponsePane({
  response,
  error,
  errorTitle = 'No response',
  sending,
  method,
  saveMock,
  tests,
  checking = false,
  hasChecks = false,
  copyTo,
  jar,
  requestName,
  examples = [],
  saveExample,
  deleteExample,
  layoutToggle,
}: ResponsePaneProps) {
  const [view, setView] = useState<View>('body');
  const [savingMock, setSavingMock] = useState(false);
  const [savingExample, setSavingExample] = useState(false);
  const [openExample, setOpenExample] = useState<string | null>(null);
  const shownExample = examples.find((example) => example.name === openExample);
  if (shownExample !== undefined)
    return (
      <ExampleView
        example={shownExample}
        remove={deleteExample}
        onBack={() => {
          setOpenExample(null);
        }}
      />
    );
  const picker = <ExamplePicker examples={examples} onOpen={setOpenExample} />;
  const answer = sending || error !== null ? undefined : response;
  const views = VIEWS.filter((item) => item !== 'tests' || hasChecks || tests !== undefined);
  const shown: View = views.includes(view) ? view : 'body';
  const results = tests?.outcome?.results ?? [];
  const passed = results.filter((result) => result.passed).length;
  const holds = (item: View, from: RunnerResponse): string => {
    const count = item === 'headers' ? from.headers.length : item === 'cookies' ? setCookiesOf(from.headers).length : 0;
    if (item === 'tests' && results.length > 0) return `${String(passed)}/${String(results.length)}`;
    return count === 0 ? '' : String(count);
  };
  return (
    <>
      <ResponsePanel
        words={WORDS}
        busy={sending}
        status={answer === undefined ? undefined : { text: `${String(answer.status)} ${answer.statusText}`.trim(), tone: panelTone(answer.status) }}
        facts={answer === undefined ? [] : [`${String(answer.timing.totalMs)} ms`, formatSize(answer.size)]}
        failure={error === null || sending ? undefined : { title: errorTitle, text: error }}
        // The layout switch shows in every state, not only once a response has come (UX-15).
        actions={
          <>
            {answer !== undefined && saveMock !== undefined && method !== undefined && (
              <button type="button" onClick={() => { setSavingMock(true); }}>Save as response</button>
            )}
            {answer !== undefined && saveExample !== undefined && answer.encoding === 'utf8' && !answer.truncated && (
              <button type="button" onClick={() => { setSavingExample(true); }}>Save as example</button>
            )}
            {sending ? null : picker}
            {layoutToggle}
          </>
        }
        note={
          answer?.localToken === undefined ? null : (
            <p className="runner-muted runner-local-token" role="status">{LOCAL_TOKEN_NOTES[answer.localToken]}</p>
          )
        }
        views={
          answer === undefined
            ? undefined
            : {
                id: 'runner-response',
                label: 'Response views',
                tabs: views.map((item) => {
                  const held = holds(item, answer);
                  return { id: item, title: held === '' ? VIEW_NAMES[item] : `${VIEW_NAMES[item]} · ${held}` };
                }),
                active: shown,
                onActivate: (id) => { setView(id as View); },
                words: { more: 'More response views', unsaved: '' },
                children: (id) => (
                  <div className="runner-view">
                    {id === 'body' ? (
                      <ResponseBody response={answer} />
                    ) : id === 'headers' ? (
                      <HeaderTable label="Response headers" headers={answer.headers} />
                    ) : id === 'cookies' ? (
                      <ResponseCookies headers={answer.headers} jar={jar} />
                    ) : id === 'tests' ? (
                      <TestsView tests={tests} checking={checking} copyTo={copyTo} />
                    ) : (
                      <Timeline response={answer} />
                    )}
                  </div>
                ),
              }
        }
      />
      {savingExample && answer !== undefined && saveExample !== undefined && (
        <SaveExampleDialog
          requestName={requestName ?? 'The request'}
          suggested={`${String(answer.status)} ${answer.statusText}`.trim()}
          existing={examples}
          save={saveExample}
          onClose={() => { setSavingExample(false); }}
        />
      )}
      {savingMock && answer !== undefined && saveMock !== undefined && method !== undefined && (
        <SaveMockDialog
          target={`${method} ${answer.url}`}
          suggested={suggestedScenario(answer.url, answer.status)}
          save={saveMock}
          onClose={() => { setSavingMock(false); }}
        />
      )}
    </>
  );
}
