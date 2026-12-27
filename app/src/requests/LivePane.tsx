import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';

import type { RunnerLiveKind, RunnerLiveMessage } from '../api/admin-api.gen';
import { shortcutLabel } from '../commands/registry';
import { ResponsePanel } from '../components/ResponsePanel';

import { HeaderTable } from './HeaderTable';
import {
  directionLabel,
  filterMessages,
  fullData,
  messageProblem,
  summary,
  timeOf,
  type DirectionFilter,
  type MessageFormat,
} from './live';
import type { LiveState } from './useLive';
import './live.css';

type View = 'messages' | 'headers';
/** What is typed in the message box. The pane holds it, so it stays when Headers is on show. */
type Draft = Readonly<{ text: string; format: MessageFormat; problem: string | null }>;
const DIRECTIONS: readonly { id: DirectionFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'in', label: 'Received' },
  { id: 'out', label: 'Sent' },
];

export type LivePaneProps = Readonly<{
  /** The Response below switch, shown in the head (UX-15). */
  layoutToggle?: ReactNode;
  kind: RunnerLiveKind;
  live: LiveState;
  /** Sends text on the WebSocket; answers why it failed, or `null`. Left out when the user can't send. */
  onSend?: (text: string) => Promise<string | null>;
  onClear: () => void;
}>;

/** One message of the list: its time, direction, event name and first line, opening to the whole data. */
function MessageRow({ message }: { message: RunnerLiveMessage }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null);
  const direction = directionLabel(message);
  const full = fullData(message);
  return (
    <li className={`live-row ${message.direction}`}>
      <button
        type="button"
        className="live-row-head"
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        <time dateTime={message.at}>{timeOf(message.at)}</time>
        <span className="live-dir" title={direction.words}>
          <span aria-hidden="true">{direction.arrow}</span>
          <span className="live-sr">{direction.words}</span>
        </span>
        {message.event !== undefined && <span className="live-event">{message.event}</span>}
        <span className="live-summary">{summary(message)}</span>
        {message.truncated === true && <span className="live-cut">cut at 1 MB</span>}
      </button>
      {open && (
        <div className="live-row-body">
          {message.eventId !== undefined && (
            <p className="runner-muted">Event id: {message.eventId}</p>
          )}
          {message.type === 'binary' && (
            <p className="runner-muted">Binary data, shown as base64.</p>
          )}
          <pre>{full}</pre>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(message.data).then(
                () => {
                  setCopied('done');
                },
                () => {
                  setCopied('failed');
                },
              );
            }}
          >
            {copied === 'done' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy'}
          </button>
        </div>
      )}
    </li>
  );
}

/** The box that sends a message on an open WebSocket, as text or as checked JSON. */
function Composer({
  draft: { text, format, problem },
  onDraft,
  onSend,
  disabled,
}: {
  draft: Draft;
  onDraft: (change: Partial<Draft>) => void;
  onSend: (text: string) => Promise<string | null>;
  disabled: boolean;
}) {
  const [sending, setSending] = useState(false);
  const send = () => {
    if (disabled || sending) return;
    const reason = messageProblem(text, format);
    onDraft({ problem: reason });
    if (reason !== null) return;
    setSending(true);
    void onSend(text).then((failed) => {
      setSending(false);
      onDraft(failed === null ? { problem: null, text: '' } : { problem: failed });
    });
  };
  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key === 'Enter'
    ) {
      // The request line takes this key for Connect: here it sends the message instead.
      event.preventDefault();
      event.stopPropagation();
      send();
    }
  };
  return (
    <div className="live-composer">
      <div className="live-composer-tools">
        <label>
          <span className="live-sr">Message format</span>
          <select
            aria-label="Message format"
            value={format}
            onChange={(event) => {
              onDraft({ format: event.target.value === 'json' ? 'json' : 'text', problem: null });
            }}
          >
            <option value="text">Text</option>
            <option value="json">JSON</option>
          </select>
        </label>
        <button
          type="button"
          className="primary"
          disabled={disabled || sending || text === ''}
          onClick={send}
        >
          {sending ? 'Sending…' : 'Send message'}
          <kbd aria-hidden="true">{shortcutLabel({ key: 'Enter' })}</kbd>
        </button>
      </div>
      <textarea
        aria-label="Message"
        spellCheck={false}
        rows={3}
        value={text}
        placeholder={disabled ? 'Connect to send messages.' : 'A message to send'}
        onChange={(event) => {
          onDraft({ text: event.target.value, problem: null });
        }}
        onKeyDown={keyDown}
      />
      {problem !== null && (
        <p role="alert" className="runner-error">
          {problem}
        </p>
      )}
    </div>
  );
}

type Panel = ComponentProps<typeof ResponsePanel>;

/** The state of the connection: connected (with the status and subprotocol) or closed (with why). */
function stateOf(kind: RunnerLiveKind, live: LiveState): Pick<Panel, 'status' | 'facts' | 'source'> {
  const session = live.session;
  if (live.opening || session === undefined) return {};
  if (session.state !== 'open')
    return { status: { text: 'Closed', tone: 'bad' }, facts: session.closeReason === undefined ? [] : [session.closeReason] };
  return {
    status: { text: 'Connected', tone: 'ok' },
    facts: [String(session.status), ...(session.protocol === undefined ? [] : [session.protocol])],
    // Not a fact: those are said again on each change, and this one changes with every message.
    source: `${kind === 'websocket' ? `${String(session.sent)} sent, ` : ''}${String(session.received)} received`,
  };
}

/**
 * The messages of a live request (T17.E7), in place of the response: the state of the connection, the messages as they
 * arrive (newest last), filters, the handshake headers and, for a WebSocket, a box to send messages.
 */
export function LivePane({ kind, live, onSend, onClear, layoutToggle }: LivePaneProps) {
  const [view, setView] = useState<View>('messages');
  const [direction, setDirection] = useState<DirectionFilter>('all');
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<Draft>({ text: '', format: 'text', problem: null });
  const list = useRef<HTMLOListElement>(null);
  const follow = useRef(true);
  const shown = filterMessages(live.messages, direction, text);
  const count = shown.length;

  // The list follows new messages while it is scrolled to the end.
  useEffect(() => {
    const element = list.current;
    if (element !== null && follow.current) element.scrollTop = element.scrollHeight;
  }, [count]);

  const session = live.session;
  const what = kind === 'websocket' ? 'WebSocket' : 'event stream';
  const composer = kind === 'websocket' && onSend !== undefined && (
    <Composer draft={draft} onDraft={(change) => { setDraft((current) => ({ ...current, ...change })); }} onSend={onSend} disabled={session?.state !== 'open'} />
  );
  const waiting = session === undefined && !live.opening;
  const messages = (
    <>
            <div className="live-tools">
              {kind === 'websocket' && (
                <div className="live-seg" role="group" aria-label="Show">
                  {DIRECTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={direction === item.id}
                      onClick={() => {
                        setDirection(item.id);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
              <input
                type="search"
                aria-label="Filter messages"
                placeholder="Filter messages"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                }}
              />
            </div>
            {live.dropped > 0 && (
              <p className="runner-muted">
                {live.dropped} older {live.dropped === 1 ? 'message was' : 'messages were'} no
                longer kept. The engine keeps the newest 1,000.
              </p>
            )}
            {shown.length === 0 ? (
              <p className="runner-muted">
                {live.messages.length === 0
                  ? `Nothing on the ${what} yet.`
                  : 'No message matches the filter.'}
              </p>
            ) : (
              <ol
                ref={list}
                className="live-list"
                aria-label="Messages, newest last"
                onScroll={(event) => {
                  const element = event.currentTarget;
                  follow.current =
                    element.scrollHeight - element.scrollTop - element.clientHeight < 24;
                }}
              >
                {shown.map((message) => (
                  <MessageRow key={message.seq} message={message} />
                ))}
              </ol>
            )}
    </>
  );
  return (
    <ResponsePanel
      words={{
        title: 'Messages',
        empty:
          kind === 'websocket'
            ? 'Connect to open the WebSocket. Messages both ways show here, and you can send your own.'
            : 'Connect to open the event stream. Events show here as the server sends them.',
        busy: 'Connecting…',
        cancel: '',
      }}
      busy={live.opening}
      {...stateOf(kind, live)}
      failure={live.error === null ? undefined : { title: 'No connection', text: live.error }}
      actions={
        <>
          {live.messages.length > 0 && <button type="button" onClick={onClear}>Clear</button>}
          {layoutToggle}
        </>
      }
      views={{
        id: 'runner-live',
        label: 'Connection views',
        tabs: [
          { id: 'messages', title: 'Messages', count: live.messages.length },
          { id: 'headers', title: 'Headers', count: session?.headers.length ?? 0 },
        ],
        active: view,
        onActivate: (id) => { setView(id as View); },
        words: { more: 'More connection views', unsaved: '' },
        children: (id) => (
          <div className="runner-view live-view">
            {id === 'messages' ? (
              <>
                {waiting ? null : messages}
                {composer}
              </>
            ) : session === undefined || session.headers.length === 0 ? (
              <p className="runner-muted">No headers yet.</p>
            ) : (
              <HeaderTable label="Handshake headers" headers={session.headers} />
            )}
          </div>
        ),
      }}
    />
  );
}
