import { useRef, useState, type ClipboardEvent, type Ref } from 'react';

import type { RunnerEnvironment } from '../api/admin-api.gen';
import { shortcutLabel } from '../commands/registry';
import { AddressLine } from '../components/AddressLine';
import { ContextMenu, menuPosition, type MenuItem, type MenuPosition } from '../components/ContextMenu';
import { SEND_KEYS } from '../hooks/sendCommand';
import { LIVE_HINT, LIVE_METHODS } from './live';
import { METHOD_HINT, METHODS, pieces, resolve } from './model';

export type UrlBarProps = Readonly<{
  method: string;
  url: string;
  /** The field, for the focus when a request opens with Enter. */
  urlRef?: Ref<HTMLInputElement>;
  environment: RunnerEnvironment | undefined;
  environmentName: string;
  sending: boolean;
  canSend: boolean;
  dirty: boolean;
  onMethod: (method: string) => void;
  onUrl: (url: string) => void;
  /** A pasted cURL command, which replaces the request. */
  onCurl: (command: string) => void;
  onSend: () => void;
  onSave: () => void;
  canSave: boolean;
  /** Copies the request as a cURL command; `copied` says how the last copy went. */
  onCopyCurl: () => void;
  copied?: 'copying' | 'done' | 'failed' | undefined;
  /** Opens the Code sheet, the request in another language (R12). */
  onCode: () => void;
  /** For a live request (WS or SSE), where its connection stands: Send then reads Connect or Disconnect. */
  live?: 'idle' | 'opening' | 'open' | undefined;
}>;

const METHOD_GROUPS = [
  { label: 'HTTP', methods: METHODS.map((name) => ({ name, hint: METHOD_HINT[name] })) },
  { label: 'Live', methods: LIVE_METHODS.map((name) => ({ name, hint: LIVE_HINT[name] })) },
];

/** The words on the Send button: Send for a request, Connect or Disconnect for a live one. */
function sendLabel(sending: boolean, live: UrlBarProps['live']): string {
  if (live === undefined) return sending ? 'Sending…' : 'Send';
  if (live === 'opening') return 'Connecting…';
  return live === 'open' ? 'Disconnect' : 'Connect';
}

/** What a variable resolves to, in the words of the chip under the bar (R2). */
function chipText(
  environment: RunnerEnvironment | undefined,
  environmentName: string,
  name: string,
): { text: string; missing: boolean } {
  const resolved = resolve(environment, name);
  if (resolved.kind === 'value')
    return {
      text: `${name} → ${resolved.value === '' ? '(empty)' : resolved.value}`,
      missing: false,
    };
  if (resolved.kind === 'secret') return { text: `${name} → ••••••`, missing: false };
  if (resolved.kind === 'dynamic')
    return { text: `${name} → ${resolved.description}`, missing: false };
  if (name.startsWith('$')) return { text: `${name} → not a dynamic variable`, missing: true };
  return { text: `${name} → not set in ${environmentName}`, missing: true };
}

/**
 * The request line (R1, R2) in the address line of Routes (T17.W6): the method, the URL to type with its
 * `{{variables}}` coloured by whether the environment has a value, Send, Save and Code. A pasted cURL command becomes
 * the request.
 */
export function UrlBar({ urlRef, ...props }: UrlBarProps) {
  const { method, url, environment, environmentName } = props;
  const [codeMenu, setCodeMenu] = useState<{ position: MenuPosition; trigger: HTMLElement } | null>(null);
  const codeItems: MenuItem[] = [
    { id: 'curl', label: 'Copy as cURL', shortcut: shortcutLabel({ key: 'C', shift: true }), onSelect: props.onCopyCurl },
    { id: 'code', label: 'Other languages…', shortcut: shortcutLabel({ key: 'K', shift: true }), onSelect: props.onCode },
  ];
  const mirror = useRef<HTMLDivElement>(null);
  const parts = pieces(url);
  const names = [
    ...new Set(parts.flatMap((part) => (part.variable === undefined ? [] : [part.variable]))),
  ];
  const { live } = props;
  // Send stays on while a request is on its way, so it keeps the focus. The screen sends only one at a time.
  const blocked =
    live === 'open' || live === 'opening'
      ? undefined
      : !props.canSend
        ? 'Sending a request needs the editor role.'
        : url.trim() === ''
          ? 'Type an address to send to.'
          : undefined;
  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text');
    if (/^\s*curl\s/i.test(text)) {
      event.preventDefault();
      props.onCurl(text.trim());
    }
  };
  return (
    <div className="sky-send runner-line">
      <AddressLine
        label="Request"
        method={method}
        methodLabel="Method"
        methodGroups={METHOD_GROUPS}
        onMethod={props.onMethod}
        address={url}
        addressLabel="URL"
        sendLabel={sendLabel(props.sending, live)}
        sendKeys={SEND_KEYS}
        keyHint={shortcutLabel({ key: 'Enter' })}
        onSend={props.onSend}
        blocked={blocked}
        field={
          <div className="runner-url">
            <div ref={mirror} className="runner-url-mirror" aria-hidden="true">
              {parts.map((part, index) =>
                part.variable === undefined ? (
                  <span key={index}>{part.text}</span>
                ) : (
                  <span
                    key={index}
                    className={
                      resolve(environment, part.variable).kind === 'missing'
                        ? 'runner-var missing'
                        : 'runner-var'
                    }
                  >
                    {part.text}
                  </span>
                ),
              )}
            </div>
            <input
              ref={urlRef}
              aria-label="URL"
              spellCheck={false}
              autoComplete="off"
              placeholder="{{baseUrl}}/path, or paste a cURL command"
              value={url}
              onChange={(event) => {
                props.onUrl(event.target.value);
              }}
              onScroll={(event) => {
                if (mirror.current) mirror.current.scrollLeft = event.currentTarget.scrollLeft;
              }}
              onPaste={paste}
            />
          </div>
        }
        actions={
          <>
            {props.dirty && <span className="runner-dot" role="img" aria-label="Unsaved edits" title="Unsaved edits" />}
            {props.canSave && (
              <button type="button" onClick={props.onSave}>
                Save
              </button>
            )}
            {/* Code holds Copy as cURL and the other languages; the layout switch is in the response (UX-15). */}
            <button
              type="button"
              disabled={url.trim() === '' || props.copied === 'copying'}
              aria-haspopup={live === undefined ? 'menu' : undefined}
              aria-expanded={live === undefined ? codeMenu !== null : undefined}
              onClick={(event) => {
                if (live !== undefined) props.onCode();
                else setCodeMenu({ position: menuPosition(event.currentTarget), trigger: event.currentTarget });
              }}
              title={`Copy as code (${shortcutLabel({ key: 'K', shift: true })})`}
            >
              {props.copied === 'done' ? 'Copied' : props.copied === 'failed' ? 'Copy failed' : 'Code'}
            </button>
            <ContextMenu
              label="Code"
              items={codeMenu === null ? [] : codeItems}
              position={codeMenu?.position ?? null}
              returnFocus={codeMenu?.trigger}
              onClose={() => {
                setCodeMenu(null);
              }}
            />
          </>
        }
      />
      {names.length > 0 && (
        <ul className="runner-chips" aria-label="Variables in the URL">
          {names.map((name) => {
            const chip = chipText(environment, environmentName, name);
            return (
              <li key={name} className={chip.missing ? 'missing' : undefined}>
                {chip.text}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
