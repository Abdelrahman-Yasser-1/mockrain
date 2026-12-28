import { useId, type ReactNode } from 'react';

import { ViewTabs, type ViewTabsProps } from './ViewTabs';
import './response-panel.css';

export type ResponseTone = 'ok' | 'warn' | 'bad';
export type ResponsePanelProps = Readonly<{
  words: Readonly<{ title: string; empty: string; busy: string; cancel: string }>;
  status?: Readonly<{ text: string; tone: ResponseTone }> | undefined;
  /** Such as the time and the size. */
  facts?: readonly string[];
  /** Where the response came from. */
  source?: string | undefined;
  actions?: ReactNode;
  busy?: boolean;
  onCancel?: (() => void) | undefined;
  /** A call without a response: what happened, and what to do. */
  failure?: Readonly<{ title: string; text: string; action?: ReactNode }> | undefined;
  /** Shown above the views, such as why this response came. */
  note?: ReactNode;
  views?: ViewTabsProps | undefined;
}>;

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** The last response of a request, with the call that failed or still runs in the same place (T17.W3b). */
export function ResponsePanel({ words, status, facts = [], source, actions, busy = false, onCancel, failure, note, views }: ResponsePanelProps) {
  const id = useId();
  const nothing = status === undefined && failure === undefined;
  const said = busy ? words.busy : failure !== undefined ? `${sentence(failure.title)} ${failure.text}` : status === undefined ? '' : [status.text, ...facts].join(', ');
  return (
    <section className="md-response" aria-labelledby={id} aria-busy={busy}>
      <header className="md-response-head">
        <h2 id={id} className="md-response-title">{words.title}</h2>
        {status === undefined ? null : <span className="md-response-status" data-tone={status.tone}>{status.text}</span>}
        {facts.map((fact) => <span key={fact} className="md-response-fact">{fact}</span>)}
        {source === undefined ? null : <span className="md-response-fact">{source}</span>}
        {busy ? (
          <span className="md-response-busy">
            {words.busy}
            {onCancel === undefined ? null : <button type="button" onClick={onCancel}>{words.cancel}</button>}
          </span>
        ) : null}
        <div className="md-response-actions">{actions}</div>
      </header>
      {/* One place that is always there, so a screen reader hears each result once. */}
      <p role="status" className="md-response-said">{said}</p>
      {failure === undefined ? null : (
        <div className="md-response-failure">
          <strong aria-hidden="true">{failure.title}</strong>
          <p aria-hidden="true">{failure.text}</p>
          {failure.action}
        </div>
      )}
      {nothing && !busy ? <p className="md-response-note">{words.empty}</p> : null}
      {note}
      {views === undefined ? null : <ViewTabs {...views} />}
    </section>
  );
}
