import { useEffect, useEffectEvent, useRef, useState, type Ref } from 'react';

import type { Definition, EndpointDef, HttpMethodName, Scenarios } from '../api/types';
import { AddressLine } from '../components/AddressLine';
import { SplitPane } from '../components/SplitPane';
import { useToast } from '../components/Toast';
import { ViewTabs, type ViewTab } from '../components/ViewTabs';
import { Tip } from '../guide/Tip';
import { shortcutLabel } from '../commands/registry';
import { SEND_KEYS, useSendCommand } from '../hooks/sendCommand';
import { useChangedDrafts } from '../hooks/useKeptDraft';
import { NARROW, useMedia } from '../hooks/useMedia';
import { METHODS } from '../lib/endpointForm';
import { openInRequests } from '../traffic/openInRequests';
import { SPLIT } from '../yard/signalStore';
import { ActiveResponse } from './ActiveResponse';
import { addressOf, listed, paramNames, runnerCall } from './call';
import { CallBody, CallHeaders, CallParams } from './CallViews';
import { CaptureView } from './CaptureView';
import { ChecksTab } from './ChecksTab';
import { draftKeys } from './drafts';
import { GraphqlView } from './GraphqlView';
import { KIND_VIEW_TITLES, kindOf, liveAddress } from './kinds';
import { LastResponse } from './LastResponse';
import { LiveView } from './LiveView';
import { MockResponse } from './MockResponse';
import { RequestTab } from './RequestTab';
import { RouteForm } from './RouteForm';
import { endpointUrl, KIND_LABELS } from './routes';
import { useRulesPending } from './useRequestRules';
import { useResponses } from './useResponses';
import { useNow } from './useNow';
import { useRouteCall } from './useRouteCall';
import { useRouteLog } from './useRouteLog';

/**
 * The views of a route (T17.W3b). Params, Headers and Body are the call that Send sends. Mock response, Rules, Checks
 * and Settings are the route. `kind` is the own view of a GraphQL, live or capture route (E7).
 */
export type DetailTab = 'kind' | 'params' | 'headers' | 'body' | 'mock' | 'rules' | 'checks' | 'settings';

const TITLES: Record<Exclude<DetailTab, 'kind'>, string> = {
  params: 'Params',
  headers: 'Headers',
  body: 'Body',
  mock: 'Mock response',
  rules: 'Rules',
  checks: 'Checks',
  settings: 'Settings',
};
/** The window is too narrow or too low for the request and the response with a line between them. */
const ONE_COLUMN = `${NARROW}, (max-height: 640px)`;

/** Before the first Send there is no response to read, so the views above it get more room. */
const SPLIT_BEFORE_SEND = 72;

/** Whether the Checks view applies: the engine checks requests against a linked OpenAPI file on fixed-response routes only. */
export const hasChecks = (endpoint: EndpointDef): boolean => endpoint.type === 'static';

/** The views a route has. A WebSocket connects without a response, so it has no Mock response. */
export function detailTabs(endpoint: EndpointDef): DetailTab[] {
  const kind = kindOf(endpoint);
  if (kind !== null) return ['kind', ...(kind === 'websocket' ? [] : ['mock' as const]), 'rules', 'settings'];
  return ['params', 'headers', 'body', 'mock', 'rules', ...(hasChecks(endpoint) ? ['checks' as const] : []), 'settings'];
}

export interface RouteDetailProps {
  backend: string;
  endpoint: EndpointDef;
  /** Its calls, the response it is pinned to and its delay, in words. */
  facts?: readonly string[];
  definition: Definition;
  scenarios: Scenarios | undefined;
  spec: string | null;
  /** The backend's address as the app reaches it, before the base path. */
  origin: string;
  /** The view picked; null, or one this route lacks, shows the route's first view. */
  tab: DetailTab | null;
  onTab: (tab: DetailTab) => void;
  /** How much of the height the request has, in percent. */
  split: number;
  onSplit: (split: number) => void;
  /** A Send from outside, such as the menu of the tree, waits for this route to show; `onSendStarted` clears it. */
  sendPending: boolean;
  onSendStarted: () => void;
  canWrite: boolean;
  addressRef: Ref<HTMLDivElement>;
  onSaved: () => Promise<void>;
  /** Drops the edits in Settings. */
  onDiscardForm: () => void;
  /** After the form in Settings was saved. */
  onFormSaved: () => void;
  onOpenTable?: (collection: string) => void;
  /** Opens the app users, where the sign-in gets them from. */
  onOpenUsers?: () => void;
  /** Opens a request in Traffic, by its key. */
  onOpenTraffic?: (entry: string) => void;
  /** Opens Requests, after the call was put there. */
  onOpenRequests?: () => void;
  /** Opens Import a file, from Checks when no OpenAPI file is linked. */
  onImport?: () => void;
}

/**
 * Whether a route's summary says more than its method and path. Short summaries ("List products" under GET /products,
 * "Sign in" under /auth/login) only name the operation, so the detail leaves them out (UX-7).
 */
export const describes = (summary: string | undefined): summary is string =>
  summary !== undefined && summary.trim().split(/\s+/).length > 4;

/** An open route (T17.W3b): its address with Send, the views of its request, and the last response below them. */
export function RouteDetail(props: RouteDetailProps) {
  const { backend, endpoint, facts = [], definition, scenarios, spec, origin, tab, onTab, split, onSplit, sendPending, onSendStarted, canWrite, addressRef, onSaved } = props;
  const kind = kindOf(endpoint);
  const basePath = typeof definition.basePath === 'string' ? definition.basePath : undefined;
  const url = endpointUrl(origin, definition, endpoint.path);
  /** A WebSocket connects without a response, so only the other kinds have one to choose. */
  const responds = kind !== 'websocket';
  const log = useRouteLog(backend, endpoint, basePath, responds);
  const now = useNow(backend, endpoint, scenarios, log);
  const call = useRouteCall(backend, endpoint, basePath, log);
  const responses = useResponses(backend, endpoint);
  const { addToast } = useToast();
  const oneColumn = useMedia(ONE_COLUMN);
  const response = useRef<HTMLDivElement>(null);
  const [dragged, setDragged] = useState<number | null>(null);

  const ids = detailTabs(endpoint);
  const active = tab !== null && ids.includes(tab) ? tab : (ids[0] ?? 'settings');
  const keys = draftKeys(backend, endpoint.id);
  const changed = useChangedDrafts(Object.values(keys));
  const dirty: Partial<Record<DetailTab, boolean>> = { mock: changed.has(keys.responses), rules: changed.has(keys.request), settings: changed.has(keys.form) };
  const counts: Partial<Record<DetailTab, number>> = {
    params: paramNames(call.call).length + call.call.query.filter((row) => row.enabled && row.key.trim() !== '').length,
    headers: call.built.allHeaders.length,
  };
  const tabs: ViewTab[] = ids.map((id) => ({ id, title: id !== 'kind' ? TITLES[id] : kind === null ? '' : KIND_VIEW_TITLES[kind], count: counts[id] ?? 0, dirty: dirty[id] ?? false }));

  /** In one column the response can be under the edge of the window, so it comes into view. */
  const showResponse = () => {
    if (oneColumn && typeof response.current?.scrollIntoView === 'function') response.current.scrollIntoView({ block: 'nearest' });
  };
  const send = () => {
    call.send();
    showResponse();
  };
  useSendCommand(kind === null ? send : null);
  const rulesPending = useRulesPending(backend, endpoint);
  const sendAsked = useEffectEvent(() => {
    onSendStarted();
    send();
  });
  useEffect(() => {
    if (sendPending && !rulesPending) sendAsked();
  }, [sendPending, rulesPending]);

  const { onOpenRequests } = props;
  const openRequests =
    onOpenRequests === undefined
      ? undefined
      : () => {
          const { request: sent, left } = runnerCall(call.call);
          openInRequests(backend, sent);
          if (left.length > 0) addToast({ message: `${listed(left)} did not go along, because Requests keeps its open tabs on this computer. Fill ${left.length === 1 ? 'it' : 'them'} in there.` });
          onOpenRequests();
        };

  const view = (id: string) => {
    switch (id as DetailTab) {
      case 'params':
        return <CallParams endpoint={endpoint} call={call} onOpenRequests={openRequests} />;
      case 'headers':
        return <CallHeaders backend={backend} endpoint={endpoint} call={call} canWrite={canWrite} onOpenRequests={openRequests} />;
      case 'body':
        return <CallBody endpoint={endpoint} call={call} onOpenRequests={openRequests} />;
      case 'mock':
        return (
          <MockResponse
            backend={backend}
            endpoint={endpoint}
            definition={definition}
            responses={responses}
            active={now}
            entries={log.entries}
            canWrite={canWrite}
            onSaved={onSaved}
            call={{ method: call.built.request.method, path: call.built.request.path }}
            onTest={(name, scenario) => {
              call.test(name, scenario);
              showResponse();
            }}
            onOpen={(place) => {
              if (place === 'settings') onTab('settings');
              else if (place === 'users') props.onOpenUsers?.();
              else if (endpoint.type === 'crud') props.onOpenTable?.(endpoint.collection);
            }}
          />
        );
      case 'rules':
        return (
          <RequestTab
            backend={backend}
            endpoint={endpoint}
            definition={definition}
            last={log.entries.at(-1)}
            canWrite={canWrite}
            onSaved={onSaved}
            {...(props.onOpenTable === undefined ? {} : { onOpenTable: props.onOpenTable })}
          />
        );
      case 'checks':
        return (
          <ChecksTab
            backend={backend}
            endpoint={endpoint}
            definition={definition}
            spec={spec}
            canWrite={canWrite}
            onSaved={onSaved}
            {...(props.onImport === undefined ? {} : { onImport: props.onImport })}
          />
        );
      case 'settings':
        return (
          <div className="mocks-call">
            <p className="mocks-muted">
              {[kind === 'capture' ? 'Capture' : KIND_LABELS[endpoint.type], ...(endpoint.auth === 'bearer' ? ['Needs sign-in'] : []), ...facts].join(' · ')}
            </p>
            {describes(endpoint.summary) ? <p className="mocks-summary">{endpoint.summary}</p> : null}
            {canWrite ? (
              <RouteForm backend={backend} definition={definition} mode={{ kind: 'edit', endpoint }} onCancel={props.onDiscardForm} onSaved={props.onFormSaved} onOpenResponse={() => { onTab('mock'); }} />
            ) : (
              <p className="mocks-muted">Changing a route needs the editor role.</p>
            )}
          </div>
        );
      case 'kind':
        return kind === 'graphql' ? (
          <GraphqlView backend={backend} endpoint={endpoint} url={url} basePath={basePath} canWrite={canWrite} />
        ) : kind === 'capture' ? (
          <CaptureView backend={backend} endpoint={endpoint} url={url} canWrite={canWrite} />
        ) : kind === null ? null : (
          <LiveView backend={backend} endpoint={endpoint} kind={kind} url={url} canWrite={canWrite} onSaved={onSaved} />
        );
    }
  };

  const request = (
    <ViewTabs id="mocks-route" label="Route views" tabs={tabs} active={active} onActivate={(id) => { onTab(id as DetailTab); }} words={{ more: 'More views', unsaved: 'Unsaved changes' }}>
      {view}
    </ViewTabs>
  );
  // A route with a view of its own shows its results there. Only a test of its response needs this panel.
  const last =
    kind !== null && call.last === null ? null : (
      <div ref={response} className="mocks-last">
        <LastResponse
          backend={backend}
          endpoint={endpoint}
          origin={origin}
          last={call.last}
          recent={log.entries}
          logError={log.error}
          canWrite={canWrite}
          onCancel={call.cancel}
          onSaved={onSaved}
          onOpenView={(next, name) => {
            if (name !== undefined) responses.show(name);
            onTab(next);
          }}
          {...(props.onOpenTraffic === undefined ? {} : { onOpenTraffic: props.onOpenTraffic })}
        />
      </div>
    );
  return (
    <section className="mocks-route" aria-labelledby="mocks-detail-title" data-one-column={oneColumn}>
      <div className="mocks-route-top">
        <h2 id="mocks-detail-title" title={endpoint.path}><span className="sky-method" data-method={endpoint.method}>{endpoint.method}</span> {endpoint.path}</h2>
        {responds ? (
          <ActiveResponse
            backend={backend}
            endpoint={endpoint}
            active={now}
            log={log}
            canWrite={canWrite}
            onSaved={onSaved}
            onShow={responses.show}
            onNew={(preset) => {
              responses.addPreset(preset);
              onTab('mock');
            }}
          />
        ) : null}
        <Tip id="mocks-routes" screen="endpoints">Right-click a route, or press Shift+F10, to send it, copy its URL or cURL, duplicate it or delete it.</Tip>
      </div>
      {last === null || oneColumn ? (
        <div className="mocks-route-page">{request}{last}</div>
      ) : (
        <SplitPane
          label="Resize the response"
          orientation="vertical"
          first={request}
          second={last}
          size={dragged ?? (call.last === null && split === SPLIT.usual ? SPLIT_BEFORE_SEND : split)}
          minSize={SPLIT.min}
          maxSize={SPLIT.max}
          defaultSize={SPLIT.usual}
          onChange={setDragged}
          onPersist={(size) => {
            setDragged(null);
            onSplit(Math.round(size));
          }}
        />
      )}
      <div className="mocks-send">
        {kind === null ? (
          <AddressLine
            label="Request"
            method={call.call.method}
            methodLabel="Method"
            methods={METHODS}
            onMethod={(method) => { call.edit({ method: method as HttpMethodName }); }}
            address={addressOf(call.call, origin)}
            addressLabel="Address"
            addressRef={addressRef}
            copyLabel="Copy the address"
            sendLabel="Send"
            sendKeys={SEND_KEYS}
            keyHint={shortcutLabel({ key: 'Enter' })}
            onSend={send}
            notice={call.notice ?? undefined}
          />
        ) : (
          <AddressLine
            label="Request"
            method={endpoint.method}
            methodLabel="Method"
            address={kind === 'websocket' || kind === 'sse' ? liveAddress(url, kind) : url}
            addressLabel="Address"
            addressRef={addressRef}
            copyLabel="Copy the address"
            sendLabel="Send"
          />
        )}
      </div>
    </section>
  );
}
